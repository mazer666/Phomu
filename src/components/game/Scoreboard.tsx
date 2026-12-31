/**
 * Scoreboard
 *
 * Shows all players/teams with their current score, sorted by points.
 * Rendered as a side overlay or bottom sheet.
 *
 * WHY the list is a component of its own: in the landscape the scoreboard
 * stands next to the phase of the round as a permanent column. Both draw
 * the same list — the list lives in `ScoreboardList`.
 */
'use client';

import { Icon } from '@/components/art/Icon';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Player, Team, TeamMode } from '@/types/player';
import { ScoreboardList } from './ScoreboardList';

// ─── Props ────────────────────────────────────────────────────────

interface ScoreboardProps {
  players: Player[];
  teams?: Team[];
  teamMode?: TeamMode;
  winCondition: number;
  /** When true, the scoreboard is shown as a modal overlay */
  isOpen: boolean;
  onClose: () => void;
}

// ─── Komponente ───────────────────────────────────────────────────

export function Scoreboard({
  players,
  teams = [],
  teamMode = 'individual',
  winCondition,
  isOpen,
  onClose,
}: ScoreboardProps) {
  const { t } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  // WHY the ref: the parent hands the callback down as an inline arrow, so
  // its identity changes with every render. The effect of the dialog must
  // not run again because of that — otherwise the focus would jump back
  // into the panel on every render of the game.
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus management and Escape key handling — the same pattern as the
  // modal of the QR scanner (UI-013).
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/** Background overlay for closing */}
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            // WHY the pointer events: while the panel slides out, it still
            // lies over the screen and would swallow the clicks of the
            // player. The surface has to be usable again at once.
            exit={{ opacity: 0, pointerEvents: 'none' }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            aria-hidden
          />

          {/** Scoreboard-Panel */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            // WHY the marker: the development overlay of the framework brings
            // a dialog of its own into the page. The tests have to be able to
            // tell the dialogs of the product from the one of the tooling.
            data-phomu-dialog="scoreboard"
            aria-label={t('game.scoreboard.title')}
            key="panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            // WHY the pointer events: while the panel slides out, it still
            // lies over the screen and would swallow the clicks of the
            // player. The surface has to be usable again at once.
            exit={{ x: '100%', pointerEvents: 'none' }}
            transition={{ type: 'spring', stiffness: 350, damping: 35 }}
            className="fixed right-0 top-0 h-full w-72 z-50 flex flex-col"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              borderLeft: '1px solid var(--color-border)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-5 py-4 border-b"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <h2 className="text-lg font-black">
                {t('game.scoreboard.title')}
              </h2>
              <button
                ref={closeButtonRef}
                onClick={onClose}
                type="button"
                className="opacity-60 hover:opacity-100 transition-opacity text-lg min-h-[44px] min-w-[44px]"
                aria-label={t('game.scoreboard.closeAriaLabel')}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {/* Spieler- / Teamliste */}
            <div className="flex-1 overflow-y-auto">
              <ScoreboardList
                players={players}
                teams={teams}
                teamMode={teamMode}
                winCondition={winCondition}
              />
            </div>

            {/* Gewinnscore-Anzeige */}
            <div
              className="px-5 py-3 text-xs opacity-50 border-t"
              style={{ borderColor: 'var(--color-border)' }}
            >
              {t('game.scoreboard.winCondition', { count: winCondition })}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
