'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import type { MusicProvider } from '@/config/game-config';
import type { TranslationKey } from '@/i18n/types';
import { Icon } from '@/components/art/Icon';

const PROVIDERS: Array<{
  value: MusicProvider;
  labelKey: TranslationKey;
  noteKey: TranslationKey;
}> = [
  {
    value: 'youtube',
    labelKey: 'settings.audio.providerYouTube',
    noteKey: 'settings.audio.providerStandard',
  },
  {
    value: 'spotify-premium',
    labelKey: 'settings.audio.providerSpotify',
    noteKey: 'settings.audio.providerEmbedded',
  },
  {
    value: 'spotify-free',
    labelKey: 'settings.audio.providerSpotifyFree',
    noteKey: 'settings.audio.providerPreviewBased',
  },
  {
    value: 'amazon-music-premium',
    labelKey: 'settings.audio.providerAmazonUnlimited',
    noteKey: 'settings.audio.providerEmbedded',
  },
  {
    value: 'amazon-music',
    labelKey: 'settings.audio.providerAmazonPrime',
    noteKey: 'settings.audio.providerEmbedded',
  },
];

export default function SettingsAudioPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromLobby = searchParams.get('from') === 'lobby';
  const {
    preferredMusicProvider,
    setPreferredMusicProvider,
    preferredPlayer,
    setPreferredPlayer,
    musicEnabled,
    musicVolume,
    sfxEnabled,
    sfxVolume,
    setAudioSettings,
    currentRound,
  } = useGameStore();
  const gameIsActive = currentRound > 0;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto w-full max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      <Header
        title={`${t('settings.audio.title')}`}
        onBack={() => router.push(fromLobby ? '/lobby' : '/settings')}
        backLabel={
          fromLobby
            ? t('settings.audio.backToLobby')
            : t('settings.backToOverview')
        }
        gameIsActive={gameIsActive}
        onBackToGame={() => router.push('/game')}
      />

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 space-y-4">
        <p className="text-xs uppercase tracking-widest font-black text-[var(--color-text-secondary)]">
          {t('settings.musicProvider')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {PROVIDERS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPreferredMusicProvider(p.value)}
              className={`text-left rounded-xl border p-3 transition-colors ${preferredMusicProvider === p.value ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10' : 'border-[var(--color-border)] bg-[var(--color-bg)]'}`}
            >
              <p className="font-black text-sm">{t(p.labelKey)}</p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {t(p.noteKey)}
              </p>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 space-y-4">
        <p className="text-xs uppercase tracking-widest font-black text-[var(--color-text-secondary)]">
          {t('settings.audio.playerModeSection')}
        </p>
        <div className="flex bg-[var(--color-bg)] border border-[var(--color-border)] p-1 rounded-xl">
          <button
            onClick={() => setPreferredPlayer('standard')}
            className={`flex-1 py-2 min-h-[44px] rounded-lg text-xs font-black ${preferredPlayer === 'standard' ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-text-secondary)]'}`}
          >
            {t('settings.audio.playerStandard')}
          </button>
          <button
            onClick={() => setPreferredPlayer('music')}
            className={`flex-1 py-2 min-h-[44px] rounded-lg text-xs font-black ${preferredPlayer === 'music' ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-text-secondary)]'}`}
          >
            {t('settings.audio.playerMusic')}
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 space-y-4">
        <ToggleRow
          label={t('settings.audio.backgroundMusic')}
          enabled={musicEnabled}
          onToggle={() => setAudioSettings({ musicEnabled: !musicEnabled })}
        />
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          disabled={!musicEnabled}
          value={Math.round(musicVolume * 100)}
          aria-label={t('game.settings.musicVolume')}
          onChange={(e) =>
            setAudioSettings({ musicVolume: Number(e.target.value) / 100 })
          }
          className="w-full accent-[var(--color-accent)]"
        />

        <ToggleRow
          label={t('settings.audio.soundEffects')}
          enabled={sfxEnabled}
          onToggle={() => setAudioSettings({ sfxEnabled: !sfxEnabled })}
        />
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          disabled={!sfxEnabled}
          value={Math.round(sfxVolume * 100)}
          aria-label={t('game.settings.sfxVolume')}
          onChange={(e) =>
            setAudioSettings({ sfxVolume: Number(e.target.value) / 100 })
          }
          className="w-full accent-[var(--color-accent)]"
        />
      </section>
    </main>
  );
}

function Header({
  title,
  onBack,
  backLabel,
  gameIsActive,
  onBackToGame,
}: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  gameIsActive?: boolean;
  onBackToGame?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <header className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <h1 className="text-2xl font-black">{title}</h1>
      <div className="flex flex-wrap gap-2">
        {gameIsActive && onBackToGame && (
          <button
            onClick={onBackToGame}
            className="px-4 py-2 min-h-[44px] rounded-xl bg-[var(--color-accent)] text-white text-sm font-black"
          >
            {t('settings.toGame')}
          </button>
        )}
        <button
          onClick={onBack}
          className="px-4 py-2 min-h-[44px] rounded-xl border border-[var(--color-border)] text-[var(--color-text)] text-sm font-black hover:bg-[var(--color-bg-secondary)]"
        >
          {backLabel}
        </button>
      </div>
    </header>
  );
}

function ToggleRow({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-black uppercase tracking-wider text-[var(--color-text)]">
        {label}
      </p>
      <button
        onClick={onToggle}
        aria-pressed={enabled}
        className={`px-3 py-1 min-h-[44px] min-w-[44px] rounded-lg text-xs font-black shrink-0 ${enabled ? 'bg-[var(--color-success)]/15 text-[var(--color-success)] border border-[var(--color-success)]/30' : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'}`}
      >
        {enabled ? t('settings.on') : t('settings.off')}
      </button>
    </div>
  );
}
