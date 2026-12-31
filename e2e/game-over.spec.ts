import { test, expect, type Page } from '@playwright/test';
import en from '../src/i18n/locales/en.json';
import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';

async function seedGameOverState(
  page: Page,
  baseURL: string | undefined,
  state: Record<string, unknown>
) {
  await page.addInitScript((persistedState) => {
    localStorage.setItem('i18nextLng', 'en');
    localStorage.setItem(
      'phomu-game-state',
      JSON.stringify({
        state: persistedState,
        version: 0,
      })
    );
  }, state);

  await page.goto(
    `${(baseURL ?? 'http://127.0.0.1:3000').replace(/\/$/, '')}/game-over`
  );
  // The development toolbar is not part of the product under test.
  await page.addStyleTag({
    content: 'nextjs-portal { display:none !important; }',
  });
}

test.describe('Game-over screen', () => {
  test('renders 5-player podium (1-3), standings list (4-5), no overflow, and Play again works', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    const players = [
      {
        id: 'p1',
        name: 'Alice',
        score: 50,
        isPilot: true,
        isEliminated: false,
        isSpectator: false,
        avatar: 'note',
      },
      {
        id: 'p2',
        name: 'Bob',
        score: 40,
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'mic',
      },
      {
        id: 'p3',
        name: 'Charlie',
        score: 30,
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'disc',
      },
      {
        id: 'p4',
        name: 'Diana',
        score: 20,
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'headphones',
      },
      {
        id: 'p5',
        name: 'Evan',
        score: 10,
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'guitar',
      },
    ];

    await seedGameOverState(page, baseURL, {
      players,
      teams: [],
      config: DEFAULT_GAME_CONFIG,
      currentRound: 6,
      isGameOver: true,
      totalXP: 150,
    });

    // Winner hero
    await expect(
      page.getByRole('heading', { name: 'Alice wins!' })
    ).toBeVisible();

    // Podium (places 1-3) and standings list (places 4-5)
    const podium = page.getByRole('region', {
      name: en.game.scoreboard.title,
    });
    await expect(podium).toBeVisible();
    await expect(podium).toContainText('Alice');
    await expect(podium).toContainText('50');
    await expect(podium).toContainText('Bob');
    await expect(podium).toContainText('40');
    await expect(podium).toContainText('Charlie');
    await expect(podium).toContainText('30');

    const standingsList = page.getByRole('region', {
      name: en.gameover.standings,
    });
    await expect(standingsList).toBeVisible();
    await expect(standingsList).toContainText('4.');
    await expect(standingsList).toContainText('Diana');
    await expect(standingsList).toContainText('20');
    await expect(standingsList).toContainText('5.');
    await expect(standingsList).toContainText('Evan');
    await expect(standingsList).toContainText('10');

    // No horizontal or outer-document overflow
    const overflow = await page.evaluate(() => ({
      horizontal:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      vertical:
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight,
    }));
    expect(overflow.horizontal).toBeLessThanOrEqual(0);
    expect(overflow.vertical).toBeLessThanOrEqual(4);

    // Play again resets to /game
    await page.getByRole('button', { name: en.gameover.playAgain }).click();
    await expect(page).toHaveURL(/\/game$/);
  });

  test('displays the winning team in team mode', async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    const teams = [
      {
        id: 'team-1',
        name: 'The Rockers',
        playerIds: ['p1', 'p2'],
        score: 75,
        color: '#ff6b35',
      },
      {
        id: 'team-2',
        name: 'Pop Stars',
        playerIds: ['p3', 'p4'],
        score: 45,
        color: '#4ecdc4',
      },
    ];

    const players = [
      {
        id: 'p1',
        name: 'Alice',
        score: 40,
        teamId: 'team-1',
        isPilot: true,
        isEliminated: false,
        isSpectator: false,
        avatar: 'note',
      },
      {
        id: 'p2',
        name: 'Bob',
        score: 35,
        teamId: 'team-1',
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'mic',
      },
      {
        id: 'p3',
        name: 'Charlie',
        score: 25,
        teamId: 'team-2',
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'disc',
      },
      {
        id: 'p4',
        name: 'Diana',
        score: 20,
        teamId: 'team-2',
        isPilot: false,
        isEliminated: false,
        isSpectator: false,
        avatar: 'headphones',
      },
    ];

    await seedGameOverState(page, baseURL, {
      players,
      teams,
      config: { ...DEFAULT_GAME_CONFIG, teamMode: 'fixed' },
      currentRound: 6,
      isGameOver: true,
      totalXP: 120,
    });

    await expect(
      page.getByRole('heading', { name: 'The Rockers wins!' })
    ).toBeVisible();

    const podium = page.getByRole('region', {
      name: en.game.scoreboard.title,
    });
    await expect(podium).toContainText('The Rockers');
    await expect(podium).toContainText('75');
    await expect(podium).toContainText('Pop Stars');
    await expect(podium).toContainText('45');
  });
});
