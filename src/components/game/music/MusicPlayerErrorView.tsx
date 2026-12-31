/** Error and auto-skip fallback overlay rendered inside the music player dialog. */
'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art/Icon';

interface MusicPlayerErrorViewProps {
  visible: boolean;
  fallbackCount: number;
  videoIndex: number;
  autoSkipCountdown: number | null;
  isStandardYouTubeDomain: boolean;
  canReportMissing: boolean;
  onSkip: () => void;
  onToggleDomain: () => void;
  onReportMissing: () => void;
}

export function MusicPlayerErrorView({
  visible,
  fallbackCount,
  videoIndex,
  autoSkipCountdown,
  isStandardYouTubeDomain,
  canReportMissing,
  onSkip,
  onToggleDomain,
  onReportMissing,
}: MusicPlayerErrorViewProps) {
  const { t } = useTranslation();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#121215] p-6 text-center"
        >
          <div className="w-16 h-16 bg-red-500/20 rounded-3xl flex items-center justify-center mb-4 border border-red-500/30">
            <span className="text-3xl text-red-500">
              <Icon name="warning" size={20} />
            </span>
          </div>

          <h2 className="text-xl font-black uppercase tracking-tight mb-1 text-red-500">
            {t('game.music.lockedOrError')}
          </h2>
          <p className="text-xs text-white/40 max-w-sm mb-6 leading-relaxed">
            {t('game.music.videoUnavailable')}
          </p>

          {fallbackCount > 1 && (
            <p className="text-[10px] text-white/30 mb-3 uppercase tracking-widest">
              {t('game.music.fallbacksTested', {
                current: Math.min(videoIndex + 1, fallbackCount),
                total: fallbackCount,
              })}
            </p>
          )}

          {autoSkipCountdown !== null && (
            <div className="mb-6 px-4 py-1.5 bg-red-500/20 text-red-400 text-[10px] font-black uppercase tracking-[0.2em] rounded-full animate-pulse border border-red-400/20">
              {t('game.music.skipIn', { seconds: autoSkipCountdown })}
            </div>
          )}

          <div className="flex flex-col gap-3 w-full max-w-xs">
            <button
              onClick={onSkip}
              className="w-full bg-[var(--color-accent)] text-white h-14 rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl shadow-[var(--color-accent)]/20"
            >
              {t('game.music.skipNow')}
            </button>

            <button
              onClick={onToggleDomain}
              className="w-full py-3 min-h-[44px] text-[10px] font-black uppercase tracking-widest text-white/30 hover:text-white transition-colors"
            >
              {t('game.music.alternativePlayer', {
                variant: t(
                  isStandardYouTubeDomain
                    ? 'game.music.playerVariantMusic'
                    : 'game.music.playerVariantStandard'
                ),
              })}
            </button>

            <button
              onClick={onReportMissing}
              disabled={!canReportMissing}
              className="w-full py-2.5 rounded-xl border border-white/20 text-[10px] font-black uppercase tracking-widest text-white/70 disabled:opacity-30 hover:bg-white/10 transition-colors min-h-[44px]"
            >
              {t('game.music.reportMissing')}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
