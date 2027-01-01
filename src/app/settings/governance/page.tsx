'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { Icon } from '@/components/art/Icon';

/**
 * SettingsGovernancePage
 *
 * WHY this page carries only one control (GAP-019, GAP-020):
 *   - `overrideGovernance` (host / co-host / majority) is not enforced —
 *     there are no roles and no majority decision in the product.
 *   - `hintReleasePolicy` and `aiQueueStrategy` control no process; there
 *     is no AI hint generation in the product code.
 *   A select that changes nothing is a promise the product does not keep,
 *   so the three selects were removed from the interface. The values stay
 *   in the store (Later) and can return with a real role model / queue.
 *   What remains is the strict mode, which really disables the cheats
 *   and the jokers in the game modes.
 */
export default function SettingsGovernancePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { config, setConfig, currentRound } = useGameStore();
  const gameIsActive = currentRound > 0;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto w-full max-w-3xl mx-auto p-4 md:p-8 space-y-6">
      <Header
        title={`${t('settings.governance.title')}`}
        onBack={() => router.push('/settings')}
        gameIsActive={gameIsActive}
        onBackToGame={() => router.push('/game')}
      />

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 space-y-4">
        <h2 className="text-sm font-black uppercase tracking-widest text-[var(--color-text-secondary)] flex items-center gap-2">
          <Icon name="brain" size={20} className="text-[var(--color-accent)]" />
          {t('settings.governance.gameRules')}
        </h2>
        <ToggleRow
          label={t('settings.governance.strictMode')}
          description={t('settings.governance.strictModeDescription')}
          value={config.noCheatMode}
          onChange={(v) => setConfig({ noCheatMode: v })}
        />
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

function ToggleRow({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-black">{label}</p>
        <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
          {description}
        </p>
      </div>
      <button
        onClick={() => onChange(!value)}
        aria-pressed={value}
        className={`px-4 py-2 min-h-[44px] min-w-[44px] rounded-xl text-xs font-black shrink-0 ${value ? 'bg-[var(--color-error)]/15 text-[var(--color-error)] border border-[var(--color-error)]/30' : 'bg-[var(--color-bg)] text-[var(--color-text-secondary)] border border-[var(--color-border)]'}`}
      >
        {value ? t('settings.on') : t('settings.off')}
      </button>
    </div>
  );
}
