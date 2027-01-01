/**
 * RevealPowerMenu
 *
 * Power-user override menu in RevealPhase for round-verdict overrides
 * (mark correct or redraw).
 *
 * WHY there is no governance label here (GAP-019): the setting
 * `overrideGovernance` (host / co-host / majority) is not enforced — there
 * are no roles, no co-host identity and no majority decision in the
 * product. A label that names a mode nobody applies is a promise the
 * product does not keep, so the display was removed. The setting itself
 * stays in the store (Later) and can come back with a real role model.
 */
'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface RevealPowerMenuProps {
  isLandscape: boolean;
  onOverrideCorrect?: () => void;
  onOverrideRedraw?: () => void;
}

export function RevealPowerMenu({
  isLandscape,
  onOverrideCorrect,
  onOverrideRedraw,
}: RevealPowerMenuProps) {
  const [showPowerMenu, setShowPowerMenu] = useState(false);
  const { t } = useTranslation();
  const powerMenuId = useId();
  const powerMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const firstMenuItemRef = useRef<HTMLButtonElement>(null);
  const wasPowerMenuOpenRef = useRef(false);

  useEffect(() => {
    if (showPowerMenu) {
      firstMenuItemRef.current?.focus();
    } else if (wasPowerMenuOpenRef.current) {
      powerMenuTriggerRef.current?.focus();
    }
    wasPowerMenuOpenRef.current = showPowerMenu;
  }, [showPowerMenu]);

  useEffect(() => {
    if (!showPowerMenu) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowPowerMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPowerMenu]);

  return (
    <div className={isLandscape ? 'col-span-2' : undefined}>
      <div className="flex justify-end">
        <button
          ref={powerMenuTriggerRef}
          onClick={() => setShowPowerMenu((v) => !v)}
          className="text-[10px] text-[var(--color-text-secondary)] hover:opacity-80 transition-opacity px-2 py-1 min-h-[44px]"
          aria-label={t('game.reveal.powerActionsAria')}
          aria-expanded={showPowerMenu}
          aria-haspopup="menu"
          aria-controls={powerMenuId}
        >
          ⋯
        </button>
      </div>

      {showPowerMenu && (
        <div
          id={powerMenuId}
          role="menu"
          aria-label={t('game.reveal.powerActionsAria')}
          className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2 mt-2"
        >
          <div className="flex flex-col gap-2">
            <button
              ref={firstMenuItemRef}
              role="menuitem"
              onClick={() => {
                onOverrideCorrect?.();
                setShowPowerMenu(false);
              }}
              className="text-left px-3 py-2 min-h-[44px] rounded-lg bg-white/5 hover:bg-white/10 text-sm"
            >
              {t('game.reveal.overrideCorrect')}
            </button>
            <button
              role="menuitem"
              onClick={() => {
                onOverrideRedraw?.();
                setShowPowerMenu(false);
              }}
              className="text-left px-3 py-2 min-h-[44px] rounded-lg bg-white/5 hover:bg-white/10 text-sm"
            >
              {t('game.reveal.overrideRedraw')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
