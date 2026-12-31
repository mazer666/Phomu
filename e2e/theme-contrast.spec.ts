import { test, expect, type Page } from '@playwright/test';
import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';

const THEMES = ['jackbox', 'musicwall'] as const;
const ROUTES = [
  '/',
  '/lobby',
  '/guide',
  '/privacy',
  '/terms',
  '/game-over',
  '/settings',
  '/settings/account',
  '/settings/game-rules',
  '/settings/audio',
  '/settings/profile',
  '/browse',
] as const;

const SEEDED_PLAYERS = [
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
];

async function prepareRoute(
  page: Page,
  baseURL: string | undefined,
  route: (typeof ROUTES)[number],
  theme: (typeof THEMES)[number]
) {
  await page.addInitScript(
    ({ selectedTheme, state }) => {
      localStorage.setItem('i18nextLng', 'en');
      localStorage.setItem('phomu-theme', selectedTheme);
      localStorage.setItem(
        'phomu-game-state',
        JSON.stringify({
          state,
          version: 0,
        })
      );
    },
    {
      selectedTheme: theme,
      state: {
        players: SEEDED_PLAYERS,
        teams: [],
        config: DEFAULT_GAME_CONFIG,
        currentRound: 6,
        isGameOver: true,
        totalXP: 120,
      },
    }
  );

  const origin = (baseURL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  await page.goto(`${origin}${route}`, { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({
    content: 'nextjs-portal { display:none !important; }',
  });
  await page.evaluate((selectedTheme) => {
    document.documentElement.dataset.theme = selectedTheme;
  }, theme);
  const readyLocator =
    route === '/browse'
      ? page.locator('header input[type="search"]').first()
      : page.locator('h1').first();
  await expect(readyLocator).toBeVisible();
}

interface ContrastResult {
  text: string;
  ratio: number;
  minRatio: number;
  foreground: string;
  background: string;
  fontSize: number;
  fontWeight: number;
  skippedGradient?: boolean;
}

async function measureContrast(
  locator: ReturnType<Page['locator']>
): Promise<ContrastResult | null> {
  if ((await locator.count()) === 0) return null;
  const first = locator.first();
  if (!(await first.isVisible())) return null;

  return first.evaluate((node) => {
    const parseRgba = (color: string): [number, number, number, number] => {
      const match = color.match(/[\d.]+/g);
      if (!match || match.length < 3) return [0, 0, 0, 0];
      const r = Number(match[0]);
      const g = Number(match[1]);
      const b = Number(match[2]);
      const a = match.length >= 4 ? Number(match[3]) : 1;
      return [r, g, b, a];
    };

    const blend = (
      fg: [number, number, number, number],
      bg: [number, number, number]
    ): [number, number, number] => {
      const alpha = fg[3];
      return [
        fg[0] * alpha + bg[0] * (1 - alpha),
        fg[1] * alpha + bg[1] * (1 - alpha),
        fg[2] * alpha + bg[2] * (1 - alpha),
      ];
    };

    const luminance = (rgb: [number, number, number]): number => {
      const [r, g, b] = rgb.map((value) => {
        const normalized = value / 255;
        return normalized <= 0.04045
          ? normalized / 12.92
          : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return r * 0.2126 + g * 0.7152 + b * 0.0722;
    };

    const getEffectiveBackground = (el: Element): [number, number, number] => {
      const layers: [number, number, number, number][] = [];
      let current: Element | null = el;
      while (current) {
        const bg = parseRgba(getComputedStyle(current).backgroundColor);
        if (bg[3] > 0) {
          layers.push(bg);
          if (bg[3] >= 0.999) break;
        }
        current = current.parentElement;
      }
      let base: [number, number, number] = [255, 255, 255];
      for (let i = layers.length - 1; i >= 0; i--) {
        base = blend(layers[i], base);
      }
      return base;
    };

    const style = getComputedStyle(node);
    const fgRgba = parseRgba(style.color);
    const fontSize = parseFloat(style.fontSize);
    const fontWeight =
      parseInt(style.fontWeight, 10) ||
      (style.fontWeight === 'bold' ? 700 : 400);
    const isLarge = fontSize >= 24 || (fontSize >= 18 && fontWeight >= 700);
    const minRatio = isLarge ? 3.0 : 4.5;

    if (fgRgba[3] === 0) {
      return {
        text: (node.textContent ?? '').trim().slice(0, 40),
        ratio: 21,
        minRatio,
        foreground: style.color,
        background: 'transparent-fg',
        fontSize,
        fontWeight,
        skippedGradient: true,
      };
    }

    const bgRgb = getEffectiveBackground(node);
    const fgRgb =
      fgRgba[3] < 1
        ? blend(fgRgba, bgRgb)
        : ([fgRgba[0], fgRgba[1], fgRgba[2]] as [number, number, number]);

    const l1 = luminance(fgRgb);
    const l2 = luminance(bgRgb);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

    return {
      text: (node.textContent ?? '').trim().slice(0, 40),
      ratio,
      minRatio,
      foreground: `rgb(${Math.round(fgRgb[0])}, ${Math.round(fgRgb[1])}, ${Math.round(fgRgb[2])})`,
      background: `rgb(${Math.round(bgRgb[0])}, ${Math.round(bgRgb[1])}, ${Math.round(bgRgb[2])})`,
      fontSize,
      fontWeight,
    };
  });
}

test.describe('Theme WCAG contrast and mobile touch targets', () => {
  for (const theme of THEMES) {
    for (const route of ROUTES) {
      test(`${theme} ${route}: zero pageerror, >=44px touch targets, and WCAG contrast`, async ({
        page,
        baseURL,
      }) => {
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await page.setViewportSize({ width: 390, height: 844 });
        await prepareRoute(page, baseURL, route, theme);

        // 1. All visible interactive buttons and navigation <a href> links >= 44px (1px tolerance >= 43)
        const buttons = page.locator('button:visible');
        const buttonCount = await buttons.count();
        for (let i = 0; i < buttonCount; i++) {
          const btn = buttons.nth(i);
          const box = await btn.boundingBox();
          if (!box || box.width === 0 || box.height === 0) continue;
          const label = (
            (await btn.textContent()) ||
            (await btn.getAttribute('aria-label')) ||
            `button#${i}`
          ).trim();
          expect(
            box.height,
            `${theme} ${route} button "${label}" height`
          ).toBeGreaterThanOrEqual(43);
        }

        const navLinks = page.locator(
          'nav a[href]:visible, header a[href]:visible, footer a[href]:visible'
        );
        const navLinkCount = await navLinks.count();
        for (let i = 0; i < navLinkCount; i++) {
          const link = navLinks.nth(i);
          const box = await link.boundingBox();
          if (!box || box.width === 0 || box.height === 0) continue;
          const label = (
            (await link.textContent()) ||
            (await link.getAttribute('aria-label')) ||
            `link#${i}`
          ).trim();
          expect(
            box.height,
            `${theme} ${route} nav link "${label}" height`
          ).toBeGreaterThanOrEqual(43);
        }

        // 2. Primary heading contrast (on /browse mobile, h1 is hidden lg:flex)
        const h1Result = await measureContrast(page.locator('h1'));
        if (route !== '/browse') {
          expect(h1Result, `${theme} ${route} h1`).not.toBeNull();
        }
        if (h1Result && !h1Result.skippedGradient) {
          expect(
            h1Result.ratio,
            `${theme} ${route} h1 "${h1Result.text}" (${h1Result.foreground} on ${h1Result.background})`
          ).toBeGreaterThanOrEqual(h1Result.minRatio);
        }

        // 3. Primary CTA button / link contrast (if present)
        const ctaSelectors = [
          'a.btn-primary:visible',
          'button.btn-primary:visible',
          'main a[href*="/lobby"]:visible',
          'button:has-text("Quick setup"):visible',
          'button:has-text("Play again"):visible',
          'button:has-text("Next"):visible',
        ];
        for (const selector of ctaSelectors) {
          const cta = page.locator(selector);
          const ctaResult = await measureContrast(cta);
          if (ctaResult && !ctaResult.skippedGradient) {
            expect(
              ctaResult.ratio,
              `${theme} ${route} CTA "${ctaResult.text}" (${ctaResult.foreground} on ${ctaResult.background})`
            ).toBeGreaterThanOrEqual(ctaResult.minRatio);
            break;
          }
        }

        // 4. Footer links contrast (if footer is visible)
        const footerLinks = page.locator('footer a[href]:visible');
        const footerLinkCount = await footerLinks.count();
        for (let i = 0; i < footerLinkCount; i++) {
          const linkResult = await measureContrast(footerLinks.nth(i));
          if (linkResult && !linkResult.skippedGradient) {
            expect(
              linkResult.ratio,
              `${theme} ${route} footer link "${linkResult.text}" (${linkResult.foreground} on ${linkResult.background})`
            ).toBeGreaterThanOrEqual(linkResult.minRatio);
          }
        }

        expect(pageErrors, `${theme} ${route} pageerrors`).toEqual([]);
      });
    }
  }
});
