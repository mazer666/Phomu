'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { Icon } from '@/components/art/Icon';

export default function SettingsAccountPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { resetProgress, currentRound } = useGameStore();
  const gameIsActive = currentRound > 0;
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto w-full max-w-3xl mx-auto p-4 md:p-8 space-y-6">
      <Header
        title={`${t('settings.account.title')}`}
        onBack={() => router.push('/settings')}
        gameIsActive={gameIsActive}
        onBackToGame={() => router.push('/game')}
      />

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 space-y-3">
        <h2 className="text-lg font-black flex items-center gap-2">
          <Icon
            name="document"
            size={20}
            className="text-[var(--color-accent)]"
          />
          {t('settings.account.legalSection')}
        </h2>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/privacy"
            className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm font-black hover:border-[var(--color-accent)]/50 transition-colors"
          >
            {t('legal.privacy.linkLabel')}
          </Link>
          <Link
            href="/terms"
            className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-sm font-black hover:border-[var(--color-accent)]/50 transition-colors"
          >
            {t('legal.terms.linkLabel')}
          </Link>
        </div>
      </section>

      <section className="rounded-3xl border border-[var(--color-error)]/30 bg-[var(--color-error)]/10 p-5 space-y-3">
        <h2 className="text-lg font-black text-[var(--color-error)]">
          {t('settings.account.dangerZone')}
        </h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          {t('settings.account.resetDescription')}
        </p>

        {resetDone && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 px-4 py-3 text-sm font-bold text-[var(--color-success)] flex items-center gap-2"
          >
            <Icon name="check" size={18} className="shrink-0" />
            <span>{t('settings.account.resetDone')}</span>
          </div>
        )}

        {confirmingReset ? (
          <div
            role="region"
            aria-label={t('settings.account.dangerZone')}
            className="rounded-2xl border border-[var(--color-error)]/30 bg-[var(--color-bg-card)] p-4 space-y-3"
          >
            <p className="text-sm font-bold text-[var(--color-text)]">
              {t('settings.account.resetConfirm')}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  resetProgress();
                  setConfirmingReset(false);
                  setResetDone(true);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-error)] text-white text-sm font-black"
              >
                {t('common.confirm')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-border)] text-[var(--color-text)] text-sm font-black hover:bg-[var(--color-bg-secondary)]"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setConfirmingReset(true);
              setResetDone(false);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-error)]/40 text-[var(--color-error)] text-sm font-black hover:bg-[var(--color-error)]/10"
          >
            {t('settings.account.resetButton')}
          </button>
        )}
      </section>
    </main>
  );
}

function Header({
  title,
  onBack,
  gameIsActive,
  onBackToGame,
}: {
  title: string;
  onBack: () => void;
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
          {t('settings.backToOverview')}
        </button>
      </div>
    </header>
  );
}
