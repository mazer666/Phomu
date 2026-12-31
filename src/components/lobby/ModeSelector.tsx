'use client';

import { useState } from 'react';
import { Icon } from '@/components/art/Icon';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { GameMode } from '@/config/game-config';
import { LOBBY_MODES } from './lobby-options';
import { ModeArt, modeArtVariant } from '@/components/art/ModeArt';
import { useGameStore } from '@/stores/game-store';

interface ModeSelectorProps {
  selectedModes: GameMode[];
  onChange: (modes: GameMode[]) => void;
}

export function ModeSelector({ selectedModes, onChange }: ModeSelectorProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  // WHY the seed: the picture of a mode changes from game to game, and it
  // stays the same during the game.
  const [showMore, setShowMore] = useState(false);
  const primaryModes = LOBBY_MODES.filter(
    (mode) => !['vibe-check', 'survivor', 'cover-confusion'].includes(mode.id)
  );
  const visibleModes = [
    ...primaryModes.filter((mode) => mode.id !== 'mix-tape'),
    ...primaryModes.filter((mode) => mode.id === 'mix-tape'),
    ...(showMore
      ? LOBBY_MODES.filter((mode) => !primaryModes.includes(mode))
      : []),
  ];
  const sessionId = useGameStore((state) => state.sessionId);

  function toggleMode(modeId: GameMode) {
    if (selectedModes.includes(modeId)) {
      if (selectedModes.length === 1) return;
      onChange(selectedModes.filter((m) => m !== modeId));
    } else {
      const otherModes = selectedModes.filter((mode) =>
        modeId === 'mix-tape'
          ? !['vibe-check', 'survivor', 'cover-confusion'].includes(mode)
          : ['vibe-check', 'survivor', 'cover-confusion'].includes(modeId)
            ? mode !== 'mix-tape'
            : true
      );
      onChange([...otherModes, modeId]);
    }
  }

  const allSelected = primaryModes.every((mode) =>
    selectedModes.includes(mode.id)
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <div>
          <p className="text-[10px] font-black uppercase opacity-70 tracking-widest leading-none">
            {t('lobby.modes.label')}
          </p>
          <p
            className="text-[11px] font-black mt-0.5"
            style={{ color: 'var(--color-accent)' }}
          >
            {t('lobby.modes.active', {
              count: selectedModes.length,
              total: LOBBY_MODES.length,
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange(allSelected ? ['timeline'] : primaryModes.map((m) => m.id))
          }
          className="text-[10px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity border border-white/10 px-4 py-2.5 rounded-full hover:bg-white/5 min-h-[44px]"
        >
          {allSelected
            ? t('lobby.modes.deselectAll')
            : t('lobby.modes.selectAll')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {visibleModes.map((mode, index) => {
          const isSelected = selectedModes.includes(mode.id);
          const isLast = isSelected && selectedModes.length === 1;
          const [gradFrom, gradTo] = mode.gradient;

          return (
            <motion.button
              key={mode.id}
              type="button"
              initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      delay: index * 0.04,
                      type: 'spring',
                      stiffness: 380,
                      damping: 28,
                    }
              }
              onClick={() => toggleMode(mode.id)}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              aria-pressed={isSelected}
              className="relative text-left rounded-2xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
            >
              {/* Gradient bg */}
              <div
                className="absolute inset-0 transition-opacity duration-300"
                style={{
                  background: `linear-gradient(135deg, ${gradFrom}, ${gradTo})`,
                  opacity: isSelected ? 1 : 0.18,
                }}
              />

              {/* Border glow */}
              <div
                className="absolute inset-0 rounded-2xl border-2 transition-all duration-300"
                style={{
                  borderColor: isSelected
                    ? `${gradTo}bb`
                    : 'rgba(255,255,255,0.07)',
                  boxShadow: isSelected ? `0 0 20px ${gradFrom}44` : 'none',
                }}
              />

              {/* Dim overlay when off */}
              {!isSelected && (
                <div className="absolute inset-0 rounded-2xl bg-[#0a0a0c]/55 pointer-events-none" />
              )}

              {/* Content */}
              <div className="relative z-10 flex items-center gap-4 px-4 py-4">
                {/* Die Grafik des Modus */}
                <motion.span
                  className="shrink-0"
                  animate={
                    prefersReducedMotion
                      ? { scale: 1, rotate: 0 }
                      : {
                          scale: isSelected ? 1.12 : 1,
                          rotate: isSelected ? 0 : -3,
                        }
                  }
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 400, damping: 20 }
                  }
                >
                  <ModeArt
                    mode={mode.id}
                    variant={modeArtVariant(mode.id, sessionId)}
                    size={44}
                    className="rounded-xl"
                  />
                </motion.span>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-black text-sm uppercase tracking-tight leading-none">
                      {t(mode.titleKey)}
                    </p>
                    {isLast && (
                      <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-white/10 opacity-50">
                        {t('lobby.modes.mandatory')}
                      </span>
                    )}
                  </div>
                  <p
                    className="text-[11px] font-black italic mt-0.5 leading-tight transition-opacity duration-200"
                    style={{ opacity: isSelected ? 0.9 : 0.65 }}
                  >
                    {t(mode.taglineKey)}
                  </p>
                  <p
                    className="text-[10px] mt-1 leading-snug transition-opacity duration-200"
                    style={{ opacity: isSelected ? 0.6 : 0.55 }}
                  >
                    {t(mode.flavourKey)}
                  </p>
                </div>

                {/* Checkmark */}
                <AnimatePresence>
                  {isSelected && (
                    <motion.div
                      initial={
                        prefersReducedMotion ? false : { scale: 0, rotate: -20 }
                      }
                      animate={{ scale: 1, rotate: 0 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { scale: 0, rotate: 20 }
                      }
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : {
                              type: 'spring',
                              stiffness: 500,
                              damping: 22,
                            }
                      }
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-black text-xs shadow-lg"
                      style={{ background: gradTo }}
                    >
                      <Icon name="check" size={20} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setShowMore(!showMore)}
        aria-expanded={showMore}
        className="mode-more-button min-h-[44px]"
      >
        <Icon name="settings" size={18} />{' '}
        {t(showMore ? 'lobby.modes.fewer' : 'lobby.modes.more')}
      </button>
      {showMore && <p className="text-sm">{t('lobby.modes.mixTapeHint')}</p>}
    </div>
  );
}
