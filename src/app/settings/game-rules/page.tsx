'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { ModeSelector } from '@/components/lobby/ModeSelector';
import { PackSelector } from '@/components/lobby/PackSelector';
import type { GameMode } from '@/config/game-config';
import { Icon } from '@/components/art/Icon';

export default function SettingsGameRulesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { config, setConfig, currentRound } = useGameStore();
  const gameIsActive = currentRound > 0;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto w-full max-w-2xl mx-auto p-4 md:p-8 space-y-6">
      <header className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2">
            <Icon
              name="controller"
              size={20}
              className="text-[var(--color-accent)]"
            />
            {t('settings.gameRules.title')}
          </h1>
          {gameIsActive && (
            <p className="text-xs uppercase tracking-widest text-[var(--color-text-secondary)] font-bold mt-1">
              {t('settings.gameRules.keepPoints')}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {gameIsActive && (
            <button
              onClick={() => router.push('/game')}
              className="px-4 py-2 min-h-[44px] rounded-xl bg-[var(--color-accent)] text-white text-sm font-black"
            >
              {t('settings.toGame')}
            </button>
          )}
          <button
            onClick={() => router.push(gameIsActive ? '/settings' : '/lobby')}
            className="px-4 py-2 min-h-[44px] rounded-xl border border-[var(--color-border)] text-[var(--color-text)] text-sm font-black hover:bg-[var(--color-bg-secondary)]"
          >
            {gameIsActive
              ? t('settings.backToOverview')
              : t('settings.backToLobby')}
          </button>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-[var(--color-text-secondary)] px-1">
          {t('settings.gameRules.activeModes')}
        </h2>
        <ModeSelector
          selectedModes={config.selectedModes}
          onChange={(modes: GameMode[]) => setConfig({ selectedModes: modes })}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-black uppercase tracking-widest text-[var(--color-text-secondary)] px-1">
          {t('settings.gameRules.songPacks')}
        </h2>
        <PackSelector
          selectedPacks={config.selectedPacks}
          onChange={(packs) => setConfig({ selectedPacks: packs })}
        />
      </section>

      {gameIsActive && (
        <div className="rounded-2xl border border-[var(--color-warning,#f7c948)]/30 bg-[var(--color-warning,#f7c948)]/10 p-4 text-xs text-[var(--color-warning,#f7c948)] font-bold flex items-start gap-2">
          <Icon name="warning" size={18} className="shrink-0 mt-0.5" />
          <span>{t('settings.gameRules.changeNotice')}</span>
        </div>
      )}
    </main>
  );
}
