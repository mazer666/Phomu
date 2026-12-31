/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import type { Player } from '@/types/player';
import { ProjectorSidebar } from './ProjectorSidebar';

describe('ProjectorSidebar', () => {
  let container: HTMLDivElement;
  let root: Root;
  const numberFormat = new Intl.NumberFormat('en-US');

  const samplePlayer: Player = {
    id: 'p1',
    name: 'DJ Maya',
    score: 50,
    isEliminated: false,
    isSpectator: false,
    isPilot: true,
    color: '#22d3ee',
    avatar: 'vinyl',
  };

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
    act(() => root.unmount());
    container.remove();
  });

  function renderSidebar(
    overrides: Partial<Parameters<typeof ProjectorSidebar>[0]> = {}
  ) {
    act(() => {
      root.render(
        createElement(ProjectorSidebar, {
          activePilot: samplePlayer,
          roundPhase: 'question',
          currentMode: 'timeline',
          modeMeta: { color: '#22d3ee' },
          modeTexts: { name: 'Timeline', description: 'Order the hits' },
          config: {
            ...DEFAULT_GAME_CONFIG,
            endingCondition: 'points',
            targetPoints: 100,
          },
          leadingPlayer: samplePlayer,
          numberFormat,
          ...overrides,
        })
      );
    });
  }

  it('renders active pilot name and score, or em-dash when activePilot is undefined', () => {
    renderSidebar({ activePilot: samplePlayer });
    expect(container.textContent).toContain(i18n.t('projector.currentPioneer'));
    expect(container.textContent).toContain('DJ Maya');
    expect(container.textContent).toContain(`50 ${i18n.t('projector.points')}`);

    renderSidebar({ activePilot: undefined });
    expect(container.textContent).toContain('—');
  });

  it('renders spoiler-free question placeholder during question phase and hides it otherwise', () => {
    renderSidebar({
      roundPhase: 'question',
      modeTexts: { name: 'Hint-Master', description: 'Guess from clues' },
    });
    expect(container.textContent).toContain('Hint-Master');
    expect(container.textContent).toContain(
      i18n.t('projector.questionRunning')
    );
    expect(container.textContent).toContain('Guess from clues');

    renderSidebar({
      roundPhase: 'question',
      currentMode: 'unknown-mode',
      modeTexts: { name: 'Custom', description: '' },
    });
    expect(container.textContent).toContain('Custom');
    expect(container.textContent).not.toContain('Guess from clues');

    renderSidebar({ roundPhase: 'reveal' });
    expect(container.textContent).not.toContain(
      i18n.t('projector.questionRunning')
    );
  });

  it('renders goal and progress bar only when endingCondition is points', () => {
    renderSidebar({
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'points',
        targetPoints: 100,
      },
      leadingPlayer: { ...samplePlayer, score: 150 },
    });
    expect(container.textContent).toContain(i18n.t('projector.goalLabel'));
    expect(container.textContent).toContain('100');

    const progressFill = container.querySelector(
      '.bg-white\\/10 > div'
    ) as HTMLElement | null;
    expect(progressFill).not.toBeNull();
    expect(progressFill!.style.backgroundColor).toBe('rgb(34, 211, 238)');

    renderSidebar({
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'points',
        targetPoints: 100,
      },
      leadingPlayer: undefined,
    });
    expect(container.querySelector('.bg-white\\/10')).toBeNull();

    renderSidebar({
      config: { ...DEFAULT_GAME_CONFIG, endingCondition: 'rounds' },
    });
    expect(container.textContent).not.toContain(i18n.t('projector.goalLabel'));
  });
});
