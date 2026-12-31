/**
 * @vitest-environment jsdom
 *
 * GameAction component tests.
 *
 * Verifies the three ways the action of a phase appears: in place, in the
 * slot of the footer (the compact mode of the portrait and of the small
 * landscape), and nowhere at all when the phase of the provider differs
 * from the phase of the action.
 */
/* eslint-disable react/no-children-prop --
 * WHY: the provider and the action declare their children as a required
 * prop, so the children cannot be handed over as the third argument of
 * `createElement` — the type of the component would not be satisfied.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement, type ButtonHTMLAttributes } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  GameAction,
  GameActionsProvider,
  GameActionSlot,
} from './GameAction';

describe('GameAction', () => {
  let host: HTMLDivElement;
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    // WHY the host: the compact mode depends on the parent of the slot.
    // The host carries the `display` of the layout, the container carries
    // the markup of the application.
    host = document.createElement('div');
    container = document.createElement('div');
    host.appendChild(container);
    document.body.appendChild(host);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  /**
   * Renders the provider with the slot and the action.
   *
   * @param options.phase - The phase of the provider.
   * @param options.actionPhase - The phase of the action.
   * @param options.compactLabel - The label of the compact mode.
   * @param options.hidden - Whether the layout hides the slot (the wide layout).
   */
  function renderAction({
    phase = 'question',
    actionPhase = 'question',
    compactLabel,
    hidden = false,
  }: {
    phase?: 'question' | 'reveal' | 'drawing';
    actionPhase?: 'question' | 'reveal' | 'drawing';
    compactLabel?: string;
    hidden?: boolean;
  } = {}) {
    // The parent of the slot is the container of the application — in the
    // game it is the footer that the CSS hides in the wide layout.
    container.style.display = hidden ? 'none' : 'block';

    act(() => {
      root.render(
        createElement(GameActionsProvider, {
          phase,
          children: [
            createElement(GameActionSlot),
            createElement(GameAction, {
              phase: actionPhase,
              compactLabel,
              children: createElement(
                'button',
                { type: 'button' } as ButtonHTMLAttributes<HTMLButtonElement>,
                'Original'
              ),
            }),
          ],
        })
      );
    });
    return host;
  }

  function actionButton(): HTMLButtonElement | null {
    return container.querySelector<HTMLButtonElement>('button');
  }

  function slot(): HTMLElement | null {
    return container.querySelector<HTMLElement>('.game-action-slot');
  }

  it('renders the action in the slot of the footer in the compact mode', () => {
    renderAction();

    const target = slot();
    expect(target).not.toBeNull();
    expect(target!.contains(actionButton())).toBe(true);
    expect(container.querySelector('.game-primary-action')).not.toBeNull();
  });

  it('renders the action in place when the layout is wide', () => {
    const host = renderAction({ hidden: true });

    const target = slot();
    expect(target).not.toBeNull();
    expect(target!.contains(actionButton())).toBe(false);
    expect(host.contains(actionButton())).toBe(true);
    expect(container.querySelector('.game-primary-action')).toBeNull();
  });

  it('moves the action into the slot when the layout becomes compact', () => {
    const host = renderAction({ hidden: true });
    expect(slot()!.contains(actionButton())).toBe(false);

    act(() => {
      container.style.display = 'block';
      window.dispatchEvent(new Event('resize'));
    });

    expect(slot()!.contains(actionButton())).toBe(true);
  });

  it('renders nothing when the phase of the provider differs', () => {
    renderAction({ phase: 'question', actionPhase: 'reveal' });

    expect(actionButton()).toBeNull();
    expect(slot()).not.toBeNull();
    expect(container.querySelector('.game-primary-action')).toBeNull();
  });

  it('renders nothing when the phase of the provider differs in the wide layout', () => {
    renderAction({
      phase: 'reveal',
      actionPhase: 'question',
      hidden: true,
    });

    expect(actionButton()).toBeNull();
  });

  it('renders the action in place without a provider', () => {
    act(() => {
      root.render(
        createElement(GameAction, {
          phase: 'question',
          children: createElement(
            'button',
            { type: 'button' } as ButtonHTMLAttributes<HTMLButtonElement>,
            'Original'
          ),
        })
      );
    });

    expect(actionButton()).not.toBeNull();
    expect(actionButton()!.textContent).toBe('Original');
    expect(container.querySelector('.game-primary-action')).toBeNull();
  });

  it('shows the compact label instead of the original children', () => {
    renderAction({ compactLabel: 'Compact' });

    const button = actionButton();
    expect(button).not.toBeNull();
    expect(button!.textContent).toBe('Compact');
  });

  it('keeps the original children without a compact label', () => {
    renderAction();

    const button = actionButton();
    expect(button).not.toBeNull();
    expect(button!.textContent).toBe('Original');
  });
});
