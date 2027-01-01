/**
 * @vitest-environment jsdom
 *
 * RulesAndExtrasStep component tests.
 *
 * Verifies difficulty selection, time limit per question selection, and
 * toggling extra rules (time decay, no-cheat mode).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { TranslationKey } from '@/i18n/types';
import type { GameConfig } from '@/types/game-state';
import { RulesAndExtrasStep } from './RulesAndExtrasStep';

function makeConfig(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    selectedModes: ['timeline'],
    selectedPacks: ['global'],
    teamMode: 'individual',
    deviceMode: 'pass-the-phone',
    endingCondition: 'points',
    targetPoints: 100,
    targetRounds: 10,
    targetTimeMinutes: 60,
    winCondition: 100,
    timeLimitSeconds: null,
    difficulty: 'all',
    roundsToPlay: 10,
    timelineMaxPoints: 10,
    timeDecayEnabled: false,
    timeDecayGraceSeconds: 5,
    timeDecayStepSeconds: 5,
    timeDecayStepPoints: 1,
    minPointsPerCorrect: 1,
    onlyQRCompatible: false,
    noCheatMode: false,
    ...overrides,
  } as GameConfig;
}

describe('RulesAndExtrasStep', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderStep(
    configOverrides: Partial<GameConfig> = {},
    onUpdateConfig = vi.fn()
  ) {
    act(() => {
      root.render(
        createElement(RulesAndExtrasStep, {
          config: makeConfig(configOverrides),
          onUpdateConfig,
        })
      );
    });
    return { onUpdateConfig };
  }

  it('updates difficulty when difficulty buttons are clicked', () => {
    const { onUpdateConfig } = renderStep({ difficulty: 'all' });

    const findBtn = (labelKey: TranslationKey) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.t(labelKey))
      ) as HTMLButtonElement;

    act(() => {
      findBtn('lobby.difficulty.easyLabel').click();
      findBtn('lobby.difficulty.mediumLabel').click();
      findBtn('lobby.difficulty.hardLabel').click();
      findBtn('common.all').click();
    });

    expect(onUpdateConfig).toHaveBeenNthCalledWith(1, { difficulty: 'easy' });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(2, { difficulty: 'medium' });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(3, { difficulty: 'hard' });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(4, { difficulty: 'all' });
  });

  it('updates timeLimitSeconds when time limit buttons are clicked', () => {
    const { onUpdateConfig } = renderStep({ timeLimitSeconds: null });

    const findBtn = (subKey: TranslationKey) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.t(subKey))
      ) as HTMLButtonElement;

    act(() => {
      findBtn('lobby.timeLimit.turboSub').click();
      findBtn('lobby.timeLimit.normalSub').click();
      findBtn('lobby.timeLimit.cozySub').click();
      findBtn('lobby.timeLimit.noLimitSub').click();
    });

    expect(onUpdateConfig).toHaveBeenNthCalledWith(1, {
      timeLimitSeconds: 30,
    });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(2, {
      timeLimitSeconds: 60,
    });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(3, {
      timeLimitSeconds: 120,
    });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(4, {
      timeLimitSeconds: null,
    });
  });

  it('toggles time decay and no-cheat mode', () => {
    const { onUpdateConfig } = renderStep({
      timeDecayEnabled: true,
      noCheatMode: false,
    });

    const findBtn = (titleKey: TranslationKey) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.t(titleKey))
      ) as HTMLButtonElement;

    act(() => {
      findBtn('lobby.step5.timeDecayTitle').click();
      findBtn('lobby.step5.noCheatTitle').click();
    });

    expect(onUpdateConfig).toHaveBeenNthCalledWith(1, {
      timeDecayEnabled: false,
    });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(2, { noCheatMode: true });
  });

  it('does not offer the QR card switch any more (GAP-014)', () => {
    renderStep({ onlyQRCompatible: false });

    // The switch had no effect: every song of the catalogue is compatible
    // with a physical card. The translation key is gone as well.
    expect(i18n.exists('lobby.step5.qrModeTitle')).toBe(false);
    expect(i18n.exists('lobby.step5.qrModeDescription')).toBe(false);

    const switches = Array.from(container.querySelectorAll('[role="switch"]'));
    expect(switches).toHaveLength(2);
    for (const element of switches) {
      expect(element.textContent).not.toContain('QR');
    }
  });

  it('sets aria-pressed on difficulty and time limit buttons', () => {
    renderStep({ difficulty: 'medium', timeLimitSeconds: 60 });

    const findBtn = (key: TranslationKey) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.t(key))
      ) as HTMLButtonElement;

    expect(
      findBtn('lobby.difficulty.easyLabel').getAttribute('aria-pressed')
    ).toBe('false');
    expect(
      findBtn('lobby.difficulty.mediumLabel').getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      findBtn('lobby.difficulty.hardLabel').getAttribute('aria-pressed')
    ).toBe('false');
    expect(findBtn('common.all').getAttribute('aria-pressed')).toBe('false');

    expect(
      findBtn('lobby.timeLimit.turboSub').getAttribute('aria-pressed')
    ).toBe('false');
    expect(
      findBtn('lobby.timeLimit.normalSub').getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      findBtn('lobby.timeLimit.cozySub').getAttribute('aria-pressed')
    ).toBe('false');
    expect(
      findBtn('lobby.timeLimit.noLimitSub').getAttribute('aria-pressed')
    ).toBe('false');
  });

  it('sets role="switch" and aria-checked on extra-rule toggle buttons', () => {
    renderStep({
      timeDecayEnabled: false,
      noCheatMode: true,
    });

    const findBtn = (titleKey: TranslationKey) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.t(titleKey))
      ) as HTMLButtonElement;

    const decayBtn = findBtn('lobby.step5.timeDecayTitle');
    const noCheatBtn = findBtn('lobby.step5.noCheatTitle');

    expect(decayBtn.getAttribute('role')).toBe('switch');
    expect(decayBtn.getAttribute('aria-checked')).toBe('false');

    expect(noCheatBtn.getAttribute('role')).toBe('switch');
    expect(noCheatBtn.getAttribute('aria-checked')).toBe('true');
  });
});
