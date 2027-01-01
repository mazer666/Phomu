'use client';

import { useTranslation } from 'react-i18next';
import { PHOMU_CONFIG } from '@/config/game-config';
import type { GameConfig } from '@/types/game-state';

interface EndingConditionStepProps {
  config: GameConfig;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
}

const POINTS_PRESETS = [50, 100, 200, 500] as const;
const TIME_PRESETS = [30, 60, 90, 120, 150, 180, 210, 240] as const;

/**
 * The round presets of the lobby.
 *
 * WHY the filter: a preset outside the bounds of the rounds selection
 * would offer a value the slider refuses (`GAP-026`).
 */
const ROUNDS_PRESETS = [5, 10, 15, 20].filter(
  (preset) =>
    preset >= PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY &&
    preset <= PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY
);

/**
 * Keeps a number of rounds inside the bounds of the selection.
 *
 * WHY the clamp: the bounds of the rounds live in the configuration
 * (`PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY` / `MAX_ROUNDS_TO_PLAY`) and have to
 * hold for a preset, for the slider and for a value that a running
 * session carries (`GAP-026`).
 *
 * @param value the number of rounds
 * @returns the number of rounds inside the bounds
 */
function clampRounds(value: number): number {
  return Math.min(
    Math.max(value, PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY),
    PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY
  );
}

/**
 * Step 4 of the lobby wizard: configure when the game ends (points, rounds, or time).
 */
export function EndingConditionStep({
  config,
  onUpdateConfig,
}: EndingConditionStepProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold mb-2">{t('lobby.step4.title')}</h2>
        <p className="text-sm opacity-60">{t('lobby.step4.description')}</p>
      </div>

      <div className="grid gap-6">
        <div className="bg-[var(--color-bg-card)]/50 p-6 rounded-3xl border border-[var(--color-border)] space-y-6">
          <div className="flex flex-col gap-4">
            <div className="text-center">
              <label className="text-[10px] font-black opacity-40 uppercase tracking-widest">
                {t('lobby.step4.endingLabel')}
              </label>
              <p className="text-[9px] opacity-30 uppercase tracking-[0.2em] mt-1">
                {t('lobby.step4.endingHint')}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 p-1 bg-white/5 rounded-2xl">
              {(['points', 'rounds', 'time'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateConfig({ endingCondition: mode })}
                  className={`min-h-[44px] py-3.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                    config.endingCondition === mode
                      ? 'bg-[var(--color-accent)] text-white shadow-lg'
                      : 'opacity-40 hover:opacity-100'
                  }`}
                >
                  {mode === 'points'
                    ? t('common.points')
                    : mode === 'rounds'
                      ? t('common.round', { count: 2 })
                      : t('lobby.step4.conditionTime')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {config.endingCondition === 'points' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {POINTS_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      onUpdateConfig({ targetPoints: v, winCondition: v })
                    }
                    className={`min-h-[44px] py-3 rounded-xl text-sm font-bold border transition-all ${
                      config.targetPoints === v
                        ? 'border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent)]/10'
                        : 'border-white/10 opacity-60'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}

            {config.endingCondition === 'rounds' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ROUNDS_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      onUpdateConfig({ targetRounds: v, roundsToPlay: v })
                    }
                    className={`min-h-[44px] py-3 rounded-xl text-sm font-bold border transition-all ${
                      config.targetRounds === v
                        ? 'border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent)]/10'
                        : 'border-white/10 opacity-60'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}

            {config.endingCondition === 'time' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TIME_PRESETS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onUpdateConfig({ targetTimeMinutes: v })}
                    className={`min-h-[44px] py-3 rounded-xl text-xs font-bold border transition-all ${
                      config.targetTimeMinutes === v
                        ? 'border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent)]/10'
                        : 'border-white/10 opacity-60'
                    }`}
                  >
                    {v % 60 === 0
                      ? t('lobby.step4.hoursValue', { count: v / 60 })
                      : t('lobby.step4.minutesValue', { count: v })}
                  </button>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-white/5">
              <div className="flex items-center justify-between mb-4">
                <span className="text-[10px] font-black opacity-30 uppercase tracking-widest">
                  {t('lobby.step4.customSetting')}
                </span>
                <span className="text-xl font-black text-[var(--color-accent)]">
                  {config.endingCondition === 'points' &&
                    t('lobby.step4.pointsValue', {
                      count: config.targetPoints,
                    })}
                  {config.endingCondition === 'rounds' &&
                    t('lobby.step4.roundsValue', {
                      count: clampRounds(config.targetRounds),
                    })}
                  {config.endingCondition === 'time' &&
                    (config.targetTimeMinutes % 60 === 0
                      ? t('lobby.step4.hoursValue', {
                          count: config.targetTimeMinutes / 60,
                        })
                      : t('lobby.step4.minutesValue', {
                          count: config.targetTimeMinutes,
                        }))}
                </span>
              </div>
              <input
                type="range"
                min={
                  config.endingCondition === 'time'
                    ? 30
                    : config.endingCondition === 'rounds'
                      ? PHOMU_CONFIG.MIN_ROUNDS_TO_PLAY
                      : 5
                }
                max={
                  config.endingCondition === 'time'
                    ? 240
                    : config.endingCondition === 'rounds'
                      ? PHOMU_CONFIG.MAX_ROUNDS_TO_PLAY
                      : 500
                }
                step={config.endingCondition === 'time' ? 30 : 5}
                value={
                  config.endingCondition === 'points'
                    ? config.targetPoints
                    : config.endingCondition === 'rounds'
                      ? clampRounds(config.targetRounds)
                      : config.targetTimeMinutes
                }
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (config.endingCondition === 'points')
                    onUpdateConfig({ targetPoints: val, winCondition: val });
                  else if (config.endingCondition === 'rounds') {
                    const rounds = clampRounds(val);
                    onUpdateConfig({
                      targetRounds: rounds,
                      roundsToPlay: rounds,
                    });
                  } else onUpdateConfig({ targetTimeMinutes: val });
                }}
                className="w-full h-1.5 accent-[var(--color-accent)] bg-white/10 rounded-full cursor-pointer appearance-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
