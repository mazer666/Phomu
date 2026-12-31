'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art/Icon';

/**
 * Accessible Tap-to-Play overlay rendered above the concealed player cover
 * when browser autoplay policy blocks programmatic playback (e.g. iPadOS Safari).
 * Clicking triggers playback synchronously inside the user-gesture handler
 * without revealing the hidden song or video.
 */
export function TapToPlayOverlay({ onTap }: { onTap: () => void }) {
  const { t } = useTranslation();

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 p-4 pointer-events-none"
      data-testid="music-autoplay-overlay"
    >
      <p
        role="status"
        aria-live="polite"
        data-testid="music-audio-blocked-hint"
        className="max-w-xs rounded-xl border border-white/10 bg-black/75 px-4 py-2 text-center text-xs font-semibold text-white shadow-lg"
      >
        {t('errors.audioBlocked')}
      </p>
      <button
        type="button"
        onClick={onTap}
        aria-label={t('game.music.tapToPlayAria')}
        data-testid="music-tap-to-play"
        className="pointer-events-auto inline-flex items-center justify-center gap-2.5 min-h-[48px] min-w-[48px] px-6 py-3 rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary,#fff)] font-black text-xs uppercase tracking-widest shadow-2xl border border-white/20 hover:scale-105 active:scale-95 transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Icon name="play" size={20} />
        <span>{t('game.music.tapToPlay')}</span>
      </button>
    </div>
  );
}
