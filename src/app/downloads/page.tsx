'use client';

/**
 * DownloadsPage — the download area of the native television packages
 *
 * WHAT: renders the manifest of the download area. Every published package
 *   appears with its platform, its version label, its size, its checksum, its
 *   signature, the download itself, the source and the installation
 *   instruction (SHELL-124, REL-120).
 *
 * WHY the page shows the empty state honestly: nothing is published yet. A
 *   page that dressed an empty download area up as an available package
 *   would promise a file the reader cannot get.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PENDING_PLATFORM_KEYS,
  installationUrl,
  loadManifest,
  releasePageUrl,
  type DownloadManifest,
  type DownloadPackage,
} from './manifest';

/** The three states of the manifest on the page. */
type ManifestState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; manifest: DownloadManifest };

/**
 * Formats a file size for the reader.
 *
 * WHY the unit comes from `Intl`: the unit is part of the language of the
 * interface, and the formatter names it in the active language.
 *
 * @param bytes - The size of the file in bytes.
 * @param locale - The active language of the interface.
 * @returns The size in megabytes.
 */
function formatSize(bytes: number, locale: string): string {
  const formatter = new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'megabyte',
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  });
  return formatter.format(bytes / 1_000_000);
}

export default function DownloadsPage() {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<ManifestState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    loadManifest()
      .then((manifest) => {
        if (!cancelled) setState({ status: 'ready', manifest });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const manifest = state.status === 'ready' ? state.manifest : null;
  const packages = manifest?.packages ?? [];
  const pending = manifest?.pending ?? [];
  const tag = manifest?.tag ?? null;
  const hasRelease = Boolean(manifest?.version && tag);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto max-w-5xl mx-auto p-4 md:p-8 space-y-6">
      <header className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <h1 className="text-3xl md:text-4xl font-black">
          {t('downloads.title')}
        </h1>
        <p className="mt-2 text-sm md:text-base opacity-85 max-w-2xl">
          {t('downloads.subtitle')}
        </p>
      </header>

      {state.status === 'loading' && (
        <p role="status" className="text-sm opacity-80">
          {t('common.loading')}
        </p>
      )}

      {state.status === 'failed' && (
        <p role="alert" className="text-sm opacity-80">
          {t('downloads.loadFailed')}
        </p>
      )}

      {manifest && (
        <>
          {hasRelease && (
            <section
              aria-labelledby="downloads-release-heading"
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <h2 id="downloads-release-heading" className="text-lg font-black">
                {manifest.version}
              </h2>
              <dl className="text-sm grid sm:grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
                <dt className="font-bold">{t('downloads.publishedAt')}</dt>
                <dd>{manifest.publishedAt}</dd>
              </dl>
              {tag && (
                <a
                  href={releasePageUrl(tag)}
                  className="inline-flex items-center min-h-[44px] mt-3 underline hover:opacity-100"
                >
                  {`${t('downloads.release')} (${tag})`}
                </a>
              )}
            </section>
          )}

          {packages.length === 0 ? (
            <section
              aria-labelledby="downloads-empty-heading"
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <h2 id="downloads-empty-heading" className="text-lg font-black">
                {t('downloads.noReleaseTitle')}
              </h2>
              <p className="mt-2 text-sm opacity-80">
                {t('downloads.noReleaseDescription')}
              </p>
            </section>
          ) : (
            packages.map((entry) => (
              <PackageCard key={entry.file} entry={entry} />
            ))
          )}

          {pending.length > 0 && (
            <section
              aria-labelledby="downloads-pending-heading"
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <h2 id="downloads-pending-heading" className="text-lg font-black">
                {t('downloads.pendingTitle')}
              </h2>
              <p className="mt-2 text-sm opacity-80">
                {t('downloads.pendingDescription')}
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {pending.map((platform) => {
                  const nameKey = PENDING_PLATFORM_KEYS[platform];
                  return (
                    <li key={platform}>
                      <span className="font-bold">
                        {t('downloads.pendingPlatform')}
                      </span>
                      <span>: {nameKey ? t(nameKey) : platform}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}

/**
 * One published package of the download area.
 *
 * WHY the checksum is in its own block: the reader has to copy it and
 * compare it with the file — a checksum in a running text is unreadable.
 */
function PackageCard({ entry }: { entry: DownloadPackage }) {
  const { t, i18n } = useTranslation();

  return (
    <article
      aria-labelledby={`downloads-package-${entry.platform}`}
      className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4"
    >
      <h3
        id={`downloads-package-${entry.platform}`}
        className="text-lg font-black"
      >
        {entry.label}
      </h3>

      <dl className="text-sm grid sm:grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
        <dt className="font-bold">{t('downloads.version')}</dt>
        <dd>{entry.versionLabel}</dd>

        <dt className="font-bold">{t('downloads.size')}</dt>
        <dd>{formatSize(entry.size, i18n.language)}</dd>

        {entry.minimumVersion && (
          <>
            <dt className="font-bold">{t('downloads.minimumVersion')}</dt>
            <dd>{entry.minimumVersion}</dd>
          </>
        )}

        <dt className="font-bold">{t('downloads.checksum')}</dt>
        <dd>
          <span className="sr-only">{t('downloads.checksumLabel')}</span>
          <code className="font-mono text-xs break-all block rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border)] px-2 py-1 select-all">
            {entry.sha256}
          </code>
        </dd>

        <dt className="font-bold">{t('downloads.signature')}</dt>
        <dd>
          <code className="font-mono text-xs break-all">{entry.signature}</code>
        </dd>
      </dl>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <a
          href={entry.downloadUrl}
          className="inline-flex items-center min-h-[44px] font-bold underline hover:opacity-100"
        >
          {t('downloads.download')}
        </a>
        <a
          href={entry.sourceUrl}
          className="inline-flex items-center min-h-[44px] underline hover:opacity-100"
        >
          {t('downloads.source')}
        </a>
        <a
          href={installationUrl(entry.installation)}
          className="inline-flex items-center min-h-[44px] underline hover:opacity-100"
        >
          {t('downloads.installation')}
        </a>
      </div>
    </article>
  );
}
