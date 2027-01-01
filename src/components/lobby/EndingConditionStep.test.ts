/**
 * @vitest-environment jsdom
 *
 * EndingConditionStep component tests.
 *
 * Verifies switching between points, rounds, and time ending conditions,
 * preset buttons, custom range slider updates, and the bounds of the
 * rounds selection.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { PHOMU_CONFIG } from '@/config/game-config';
import type { GameConfig } from '@/types/game-state';
import { EndingConditionStep } from './EndingConditionStep';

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
    musicProvider: 'youtube',
    ...overrides,
  } as GameConfig;
}

describe('EndingConditionStep', () => {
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
        createElement(EndingConditionStep, {
          config: makeConfig(configOverrides),
          onUpdateConfig,
        })
      );
    });
    return { onUpdateConfig };
  }

  function setRangeValue(range: HTMLInputElement, value: string) {
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    );
    descriptor?.set?.call(range, value);
    range.dispatchEvent(new Event('change', { bubbles: true }));
  }

  it('switches ending condition modes via mode buttons', () => {
    const { onUpdateConfig } = renderStep({ endingCondition: 'points' });

    const findBtn = (text: string) =>
      Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === text
      ) as HTMLButtonElement;

    act(() => {
      findBtn(i18n.t('common.round', { count: 2 })).click();
      findBtn(i18n.t('lobby.step4.conditionTime')).click();
      findBtn(i18n.t('common.points')).click();
    });

    expect(onUpdateConfig).toHaveBeenNthCalledWith(1, {
      endingCondition: 'rounds',
    });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(2, {
      endingCondition: 'time',
    });
    expect(onUpdateConfig).toHaveBeenNthCalledWith(3, {
      endingCondition: 'points',
    });
  });

  it('renders points presets and updates targetPoints and winCondition', () => {
    const { onUpdateConfig } = renderStep({
      endingCondition: 'points',
      targetPoints: 100,
    });

    const preset200 = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '200'
    ) as HTMLButtonElement;
    act(() => {
      preset200.click();
    });
    expect(onUpdateConfig).toHaveBeenCalledWith({
      targetPoints: 200,
      winCondition: 200,
    });

    const range = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    expect(range.min).toBe('5');
    expect(range.max).toBe('500');
    expect(range.step).toBe('5');

    act(() => {
      setRangeValue(range, '250');
    });
    expect(onUpdateConfig).toHaveBeenLastCalledWith({
      targetPoints: 250,
      winCondition: 250,
    });
  });

  it('renders rounds presets and updates targetRounds and roundsToPlay', () => {
    const { onUpdateConfig } = renderStep({
      endingCondition: 'rounds',
      targetRounds: 10,
    });

    const preset15 = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '15'
    ) as HTMLButtonElement;
    act(() => {
      preset15.click();
    });
    expect(onUpdateConfig).toHaveBeenCalledWith({
      targetRounds: 15,
      roundsToPlay: 15,
    });

    const range = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    act(() => {
      setRangeValue(range, '25');
    });
    expect(onUpdateConfig).toHaveBeenLastCalledWith({
      targetRounds: 25,
      roundsToPlay: 25,
    });
  });

  it('bounds the rounds slider by the constants of the configuration (GAP-026)', () => {
    renderStep({ endingCondition: 'rounds', targetRounds: 10 });

    const range = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    expect(range.min).toBe(String(PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY));
    expect(range.max).toBe(String(PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY));
    expect(PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY).toBe(5);
    expect(PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY).toBe(500);
  });

  it('clamps a number of rounds outside the bounds (GAP-026)', () => {
    const { onUpdateConfig } = renderStep({
      endingCondition: 'rounds',
      targetRounds: 10,
    });

    const range = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;

    act(() => {
      setRangeValue(range, '1');
    });
    expect(onUpdateConfig).toHaveBeenLastCalledWith({
      targetRounds: PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY,
      roundsToPlay: PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY,
    });

    act(() => {
      setRangeValue(range, '5000');
    });
    expect(onUpdateConfig).toHaveBeenLastCalledWith({
      targetRounds: PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY,
      roundsToPlay: PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY,
    });
  });

  it('shows a number of rounds inside the bounds of the configuration (GAP-026)', () => {
    renderStep({ endingCondition: 'rounds', targetRounds: 5000 });

    expect(container.textContent).toContain(
      i18n.t('lobby.step4.roundsValue', {
        count: PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY,
      })
    );
    expect(container.textContent).not.toContain(
      i18n.t('lobby.step4.roundsValue', { count: 5000 })
    );
  });

  it('renders time presets with hours/minutes labels and updates targetTimeMinutes', () => {
    const { onUpdateConfig } = renderStep({
      endingCondition: 'time',
      targetTimeMinutes: 90,
    });

    expect(container.textContent).toContain(
      i18n.t('lobby.step4.minutesValue', { count: 90 })
    );
    expect(container.textContent).toContain(
      i18n.t('lobby.step4.hoursValue', { count: 2 })
    );

    const twoHoursBtn = Array.from(container.querySelectorAll('button')).find(
      (b) =>
        b.textContent?.trim() === i18n.t('lobby.step4.hoursValue', { count: 2 })
    ) as HTMLButtonElement;
    act(() => {
      twoHoursBtn.click();
    });
    expect(onUpdateConfig).toHaveBeenCalledWith({ targetTimeMinutes: 120 });

    const range = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    expect(range.min).toBe('30');
    expect(range.max).toBe('240');
    expect(range.step).toBe('30');

    act(() => {
      setRangeValue(range, '180');
    });
    expect(onUpdateConfig).toHaveBeenLastCalledWith({
      targetTimeMinutes: 180,
    });
  });
});
