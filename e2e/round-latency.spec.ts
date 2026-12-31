import { test, expect } from '@playwright/test';
import en from '../src/i18n/locales/en.json';
import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';

const ROUNDS = Number(process.env.PHOMU_PERF_ROUNDS ?? 10);
const PLAYER_COUNT = 6;
const STRICT_BUDGET_MS = {
  drawToQuestionP50: 500,
  revealToNextP50: 300,
};

const EXTERNAL_MEDIA_HOSTS = [
  'youtube.com',
  'ytimg.com',
  'spotify.com',
  'amazon.com',
];

const AVATARS = ['note', 'mic', 'disc', 'headphones', 'guitar', 'radio'];

interface LatencyStats {
  count: number;
  min: number;
  p50: number;
  p95: number;
  max: number;
}

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeStats(samples: number[]): LatencyStats {
  const sorted = [...samples].sort((a, b) => a - b);
  const count = sorted.length;
  const mid = Math.floor(count / 2);
  const p50 =
    count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const p95Index = Math.min(count - 1, Math.ceil(0.95 * count) - 1);

  return {
    count,
    min: roundMs(sorted[0]),
    p50: roundMs(p50),
    p95: roundMs(sorted[p95Index]),
    max: roundMs(sorted[count - 1]),
  };
}

function buildPlayers(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `perf-player-${index + 1}`,
    name: `Player ${index + 1}`,
    score: 0,
    isPilot: index === 0,
    isEliminated: false,
    isSpectator: false,
    avatar: AVATARS[index % AVATARS.length],
  }));
}

test(`measures draw-to-question and reveal-to-next latencies over ${ROUNDS} rounds`, async ({
  page,
  baseURL,
}, testInfo) => {
  test.setTimeout(Math.max(120_000, ROUNDS * 5_000));

  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (EXTERNAL_MEDIA_HOSTS.some((host) => url.includes(host))) {
      return route.abort();
    }
    return route.continue();
  });

  const seededConfig = {
    ...DEFAULT_GAME_CONFIG,
    endingCondition: 'rounds',
    targetRounds: Math.max(2, Math.ceil(ROUNDS / 6)),
    selectedModes: ['survivor'],
    musicEnabled: false,
  };

  await page.addInitScript(
    ({ config, players }) => {
      localStorage.setItem('i18nextLng', 'en');
      localStorage.setItem(
        'phomu-game-state',
        JSON.stringify({
          state: {
            players,
            teams: [],
            config,
            currentRound: 0,
          },
          version: 0,
        })
      );
    },
    { config: seededConfig, players: buildPlayers(PLAYER_COUNT) }
  );

  const rootUrl = (baseURL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  await page.goto(`${rootUrl}/lobby`);
  await page.addStyleTag({
    content: 'nextjs-portal { display:none !important; }',
  });
  await page.getByRole('button', { name: en.lobby.quickSetup }).click();
  await page.getByRole('button', { name: en.lobby.startNow }).click();

  const drawToQuestionSamples: number[] = [];
  const revealToNextSamples: number[] = [];

  const drawButton = page.locator('[data-testid="draw-card"]');
  const questionPhase = page.locator('.question-phase[data-mode="survivor"]');
  const yesButton = questionPhase.getByRole('button', {
    name: new RegExp(`^${en.modes.survivor.yes}$`, 'i'),
  });
  const closeFeedbackButton = page.getByRole('button', {
    name: 'Close feedback',
    exact: true,
  });
  const revealButton = page.getByRole('button', { name: /reveal/i });
  const nextRoundButton = page.locator('[data-testid="next-round"]:visible');
  const playAgainButton = page.getByRole('button', {
    name: en.gameover.playAgain,
  });

  await expect(drawButton).toBeVisible();

  for (let round = 1; round <= ROUNDS; round += 1) {
    const drawStart = performance.now();
    await drawButton.click();
    await expect(questionPhase).toBeVisible();
    const drawToQuestionMs = performance.now() - drawStart;
    drawToQuestionSamples.push(drawToQuestionMs);

    await yesButton.click();
    if (await closeFeedbackButton.isVisible()) {
      await closeFeedbackButton.click();
    }
    await revealButton.click();
    await expect(nextRoundButton).toBeVisible();

    const revealStart = performance.now();
    await nextRoundButton.click();
    await expect(drawButton.or(playAgainButton)).toBeVisible();
    const revealToNextMs = performance.now() - revealStart;
    revealToNextSamples.push(revealToNextMs);

    if (await playAgainButton.isVisible()) {
      await playAgainButton.click();
      await expect(drawButton).toBeVisible();
    }
  }

  for (const sample of [...drawToQuestionSamples, ...revealToNextSamples]) {
    expect(Number.isFinite(sample) && sample > 0).toBe(true);
  }

  const summary = {
    rounds: ROUNDS,
    players: PLAYER_COUNT,
    mode: 'survivor',
    strictPerf: process.env.PHOMU_STRICT_PERF === '1',
    drawToQuestionMs: computeStats(drawToQuestionSamples),
    revealToNextMs: computeStats(revealToNextSamples),
  };

  const payload = {
    ...summary,
    samples: {
      drawToQuestionMs: drawToQuestionSamples.map(roundMs),
      revealToNextMs: revealToNextSamples.map(roundMs),
    },
  };

  await testInfo.attach('round-latency.json', {
    body: JSON.stringify(payload, null, 2),
    contentType: 'application/json',
  });

  console.log('[round-latency]', JSON.stringify(summary));

  if (process.env.PHOMU_STRICT_PERF === '1') {
    expect(summary.drawToQuestionMs.p50).toBeLessThanOrEqual(
      STRICT_BUDGET_MS.drawToQuestionP50
    );
    expect(summary.revealToNextMs.p50).toBeLessThanOrEqual(
      STRICT_BUDGET_MS.revealToNextP50
    );
  }
});
