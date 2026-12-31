/**
 * RevealPowerMenu
 *
 * Power-user override menu in RevealPhase for host / co-host / majority
 * round-verdict overrides (mark correct or redraw).
 */
'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TranslationKey } from '@/i18n/variant-keys';

interface RevealPowerMenuProps {
  isLandscape: boolean;
  overrideGovernance: 'host' | 'co-host' | 'majority';
  onOverrideCorrect?: () => void;
  onOverrideRedraw?: () => void;
}

export function RevealPowerMenu({
  isLandscape,
  overrideGovernance,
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

  const governanceLabel = useMemo(() => {
    const key: TranslationKey =
      overrideGovernance === 'host'
        ? 'game.reveal.governanceHost'
        : overrideGovernance === 'co-host'
          ? 'game.reveal.governanceCoHost'
          : 'game.reveal.governanceMajority';
    return t(key);
  }, [overrideGovernance, t]);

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
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
            {t('game.reveal.governance', { mode: governanceLabel })}
          </p>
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
