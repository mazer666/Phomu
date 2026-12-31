import { useEffect } from 'react';
import type { RoundPhase } from '@/types/game-state';

export interface UseGameKeyboardShortcutsOptions {
  roundPhase: RoundPhase;
  showInGameSettings: boolean;
  showExitConfirm: boolean;
  onCancelExit: () => void;
  onToggleScoreboard: () => void;
  onNextRound: () => Promise<void> | void;
}

/**
 * Registers Escape-to-close for the exit modal and phase-level couch/projector
 * keyboard shortcuts (S for scoreboard, Enter/Space to draw or advance).
 */
export function useGameKeyboardShortcuts({
  roundPhase,
  showInGameSettings,
  showExitConfirm,
  onCancelExit,
  onToggleScoreboard,
  onNextRound,
}: UseGameKeyboardShortcutsOptions): void {
  useEffect(() => {
    if (!showExitConfirm) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancelExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExitConfirm, onCancelExit]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        showInGameSettings ||
        showExitConfirm
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 's' || event.key === 'S') {
        event.preventDefault();
        onToggleScoreboard();
        return;
      }

      if (event.key === 'Enter' || event.key === ' ') {
        if (
          target instanceof Element &&
          target.closest('button, a[href], [role="button"], [role="menuitem"]')
        ) {
          return;
        }
        if (roundPhase === 'drawing') {
          const drawButton = document.querySelector<HTMLElement>(
            '[data-testid="draw-card"]'
          );
          if (drawButton) {
            event.preventDefault();
            drawButton.click();
          }
        } else if (roundPhase === 'reveal') {
          event.preventDefault();
          void onNextRound();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showInGameSettings,
    showExitConfirm,
    roundPhase,
    onToggleScoreboard,
    onNextRound,
  ]);
}
