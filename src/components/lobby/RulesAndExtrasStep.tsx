'use client';

import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art';
import {
  DIFFICULTY_OPTIONS,
  TIME_LIMIT_OPTIONS,
} from '@/components/lobby/lobby-options';
import type { GameConfig } from '@/types/game-state';

interface RulesAndExtrasStepProps {
  config: GameConfig;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
}

/**
 * Step 5 of the lobby wizard: difficulty, time limit per question, and extra rules.
 */
export function RulesAndExtrasStep({
  config,
  onUpdateConfig,
}: RulesAndExtrasStepProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold mb-2">{t('lobby.step5.title')}</h2>
        <p className="text-sm opacity-60">{t('lobby.step5.description')}</p>
      </div>

      <div className="space-y-6">
        {/* Difficulty */}
        <div className="space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest opacity-40 ml-1">
            {t('lobby.step5.difficultyLabel')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DIFFICULTY_OPTIONS.map((o) => (
              <motion.button
                key={o.value}
                type="button"
                aria-pressed={config.difficulty === o.value}
                whileTap={{ scale: 0.93 }}
                onClick={() => onUpdateConfig({ difficulty: o.value })}
                className={`relative flex flex-col items-center gap-1.5 py-4 px-2 rounded-2xl border-2 transition-all min-h-[44px] ${
                  config.difficulty === o.value
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10'
                    : 'border-white/8 bg-white/5 opacity-50 hover:opacity-80'
                }`}
              >
                <Icon name={o.icon} size={26} className="opacity-90" />
                <span className="text-[10px] font-black uppercase tracking-tight leading-none">
                  {t(o.labelKey)}
                </span>
                {config.difficulty === o.value && (
                  <motion.div
                    layoutId="diff-indicator"
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--color-accent)] flex items-center justify-center"
                  >
                    <span className="text-[8px] font-black text-white">
                      <Icon name="check" size={12} />
                    </span>
                  </motion.div>
                )}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Time limit per question */}
        <div className="space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest opacity-40 ml-1">
            {t('lobby.step5.timeLimitLabel')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIME_LIMIT_OPTIONS.map((o) => (
              <motion.button
                key={o.value ?? 'null'}
                type="button"
                aria-pressed={(config.timeLimitSeconds ?? null) === o.value}
                whileTap={{ scale: 0.93 }}
                onClick={() => onUpdateConfig({ timeLimitSeconds: o.value })}
                className={`flex flex-col items-center gap-1 py-4 px-2 rounded-2xl border-2 transition-all min-h-[44px] ${
                  (config.timeLimitSeconds ?? null) === o.value
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10'
                    : 'border-white/8 bg-white/5 opacity-50 hover:opacity-80'
                }`}
              >
                <span
                  className="text-lg font-black tabular-nums"
                  style={{
                    color:
                      (config.timeLimitSeconds ?? null) === o.value
                        ? 'var(--color-accent)'
                        : 'inherit',
                  }}
                >
                  {o.unit === 'none'
                    ? '∞'
                    : o.unit === 'seconds'
                      ? t('lobby.timeLimit.seconds', { count: o.value })
                      : t('lobby.timeLimit.minutes', { count: o.value / 60 })}
                </span>
                <span className="text-[9px] opacity-60 uppercase tracking-tight leading-none">
                  {t(o.subKey)}
                </span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Toggle options */}
        <div className="space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest opacity-40 ml-1">
            {t('lobby.step5.extrasLabel')}
          </p>
          <div className="grid grid-cols-1 gap-3">
            {/* QR cards */}
            <motion.button
              type="button"
              role="switch"
              aria-checked={config.onlyQRCompatible ?? false}
              whileTap={{ scale: 0.98 }}
              onClick={() =>
                onUpdateConfig({
                  onlyQRCompatible: !(config.onlyQRCompatible ?? false),
                })
              }
              className={`relative flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all ${
                config.onlyQRCompatible
                  ? 'border-violet-500/60 bg-violet-500/10'
                  : 'border-white/8 bg-white/5 opacity-60 hover:opacity-90'
              }`}
            >
              <Icon name="qr" size={26} className="shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-black">
                  {t('lobby.step5.qrModeTitle')}
                </p>
                <p className="text-[10px] opacity-50 mt-0.5">
                  {t('lobby.step5.qrModeDescription')}
                </p>
              </div>
              <div
                className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${
                  config.onlyQRCompatible ? 'bg-violet-500' : 'bg-white/10'
                }`}
              >
                <motion.div
                  animate={{ x: config.onlyQRCompatible ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                  className="absolute top-1 w-4 h-4 rounded-full bg-white shadow"
                />
              </div>
            </motion.button>

            {/* Time penalty */}
            <motion.button
              type="button"
              role="switch"
              aria-checked={Boolean(config.timeDecayEnabled)}
              whileTap={{ scale: 0.98 }}
              onClick={() =>
                onUpdateConfig({ timeDecayEnabled: !config.timeDecayEnabled })
              }
              className={`relative flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all ${
                config.timeDecayEnabled
                  ? 'border-orange-500/60 bg-orange-500/10'
                  : 'border-white/8 bg-white/5 opacity-60 hover:opacity-90'
              }`}
            >
              <Icon name="hourglass" size={26} className="shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-black">
                  {t('lobby.step5.timeDecayTitle')}
                </p>
                <p className="text-[10px] opacity-50 mt-0.5">
                  {t('lobby.step5.timeDecayDescription')}
                </p>
              </div>
              <div
                className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${
                  config.timeDecayEnabled ? 'bg-orange-500' : 'bg-white/10'
                }`}
              >
                <motion.div
                  animate={{ x: config.timeDecayEnabled ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                  className="absolute top-1 w-4 h-4 rounded-full bg-white shadow"
                />
              </div>
            </motion.button>

            {/* No cheat mode (expert) */}
            <motion.button
              type="button"
              role="switch"
              aria-checked={Boolean(config.noCheatMode)}
              whileTap={{ scale: 0.98 }}
              onClick={() =>
                onUpdateConfig({ noCheatMode: !config.noCheatMode })
              }
              className={`relative flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all ${
                config.noCheatMode
                  ? 'border-red-500/60 bg-red-500/10'
                  : 'border-white/8 bg-white/5 opacity-60 hover:opacity-90'
              }`}
            >
              <Icon name="ban" size={26} className="shrink-0 opacity-70" />
              <div className="flex-1">
                <p className="text-sm font-black">
                  {t('lobby.step5.noCheatTitle')}
                </p>
                <p className="text-[10px] opacity-50 mt-0.5">
                  {t('lobby.step5.noCheatDescription')}
                </p>
              </div>
              <div
                className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${
                  config.noCheatMode ? 'bg-red-500' : 'bg-white/10'
                }`}
              >
                <motion.div
                  animate={{ x: config.noCheatMode ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                  className="absolute top-1 w-4 h-4 rounded-full bg-white shadow"
                />
              </div>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
