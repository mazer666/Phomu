'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { Icon } from '@/components/art/Icon';

const SETTINGS_SECTIONS = [
  {
    href: '/settings/profile',
    titleKey: 'settings.sections.profileTitle',
    descriptionKey: 'settings.sections.profileDescription',
    icon: 'users',
  },
  {
    href: '/settings/audio',
    titleKey: 'settings.sections.audioTitle',
    descriptionKey: 'settings.sections.audioDescription',
    icon: 'speaker',
  },
  {
    href: '/settings/governance',
    titleKey: 'settings.sections.governanceTitle',
    // WHY this description: the section used to advertise the override
    // governance, the hint release and the AI strategy. None of them is
    // enforced (GAP-019, GAP-020), so that description was removed from
    // the interface. What is left in the section — the strict mode —
    // really disables the cheats and the jokers, and this key says so.
    descriptionKey: 'settings.governance.strictModeDescription',
    icon: 'brain',
  },
  {
    href: '/settings/account',
    titleKey: 'settings.sections.legalTitle',
    descriptionKey: 'settings.sections.legalDescription',
    icon: 'document',
  },
  {
    href: '/guide',
    titleKey: 'settings.sections.guideTitle',
    descriptionKey: 'settings.sections.guideDescription',
    icon: 'compass',
  },
] as const;

export default function SettingsHubPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { totalXP, players, currentRound } = useGameStore();
  const currentLevel = Math.floor(totalXP / 100) + 1;
  const gameIsActive = currentRound > 0;

  // Numbers are formatted for the active locale (Intl, active language)
  const numberFormat = new Intl.NumberFormat(i18n.language);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto max-w-5xl mx-auto p-4 md:p-10 space-y-8">
      <header className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black flex items-center gap-2">
            <Icon
              name="settings"
              size={20}
              className="text-[var(--color-accent)]"
            />
            {t('common.settings')}
          </h1>
          <p className="text-xs uppercase tracking-widest text-[var(--color-text-secondary)] font-bold mt-1">
            {t('settings.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {gameIsActive && (
            <button
              onClick={() => router.push('/game')}
              className="px-6 py-3 min-h-[44px] rounded-2xl bg-[var(--color-accent)] text-white font-black text-sm"
            >
              {t('settings.backToGame')}
            </button>
          )}
          <button
            onClick={() => router.back()}
            className="px-6 py-3 min-h-[44px] rounded-2xl border border-[var(--color-border)] text-[var(--color-text)] font-black text-sm hover:bg-[var(--color-bg-secondary)]"
          >
            {t('common.back')}
          </button>
        </div>
      </header>

      <section className="grid sm:grid-cols-3 gap-3">
        <StatCard
          label={t('common.player')}
          value={numberFormat.format(players.length)}
        />
        <StatCard
          label={t('settings.statXp')}
          value={numberFormat.format(totalXP)}
        />
        <StatCard
          label={t('settings.statLevel')}
          value={numberFormat.format(currentLevel)}
        />
      </section>

      <section className="grid md:grid-cols-2 gap-4">
        {SETTINGS_SECTIONS.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 hover:border-[var(--color-accent)]/50 transition-colors"
          >
            <Icon
              name={section.icon}
              size={26}
              className="mb-3 text-[var(--color-accent)]"
            />
            <h2 className="text-lg font-black">{t(section.titleKey)}</h2>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              {t(section.descriptionKey)}
            </p>
          </Link>
        ))}
      </section>
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4">
      <p className="text-xs uppercase tracking-widest font-black text-[var(--color-text-secondary)]">
        {label}
      </p>
      <p className="text-2xl font-black mt-1">{value}</p>
    </div>
  );
}
