/**
 * The manifest of the download area
 *
 * WHAT: the reader of `public/downloads/releases.json` — the description of
 *   the published native packages and the links the download page needs
 *   (SHELL-124, REL-120). The download area carries every native track: the
 *   television tracks, the Android phone track and the desktop tracks
 *   (CR-0008 § 2.2).
 *
 * WHY the manifest is read at runtime: the release workflow rewrites the file
 *   when a television release is published. A page that baked the list into
 *   the build would offer a package that is no longer the current one.
 *
 * WHY the links are built here: the manifest carries repository paths, the
 *   page needs URLs. The translation between the two belongs to one place.
 */
import { publicAssetPath } from '@/utils/public-asset-path';
import type { TranslationKey } from '@/i18n/types';

/** The path of the manifest inside the exported application. */
export const MANIFEST_PATH = '/downloads/releases.json';

/**
 * The repository of Phomu — the source of every package.
 *
 * WHY it is a constant of this module: the download area links the release
 * page, the source archive and the installation guide of the repository, and
 * all three have to name the same repository.
 */
export const REPOSITORY_URL = 'https://github.com/mazer666/Phomu';

/** One published package of the download area. */
export interface DownloadPackage {
  platform: string;
  label: string;
  file: string;
  format: string;
  versionLabel: string;
  size: number;
  sha256: string;
  downloadUrl: string;
  sourceUrl: string;
  signature: string;
  installation: string;
  minimumVersion?: string;
}

/** One published release of the download area. */
export interface DownloadRelease {
  version: string | null;
  publishedAt: string | null;
  tag: string | null;
  packages: DownloadPackage[];
}

/** The manifest of the download area. */
export interface DownloadManifest {
  releases: DownloadRelease[];
  pending: string[];
}

/**
 * The translation keys of the platforms that are still being built.
 *
 * WHY the names are translated and not taken from the manifest: a platform
 * that is not published carries no label in the manifest, and the raw
 * identifier ("tv-webos") is not something a reader should have to decode.
 */
export const PENDING_PLATFORM_KEYS: Record<string, TranslationKey> = {
  'tv-android': 'downloads.pendingPlatforms.tv-android',
  'tv-webos': 'downloads.pendingPlatforms.tv-webos',
  'tv-tizen': 'downloads.pendingPlatforms.tv-tizen',
  android: 'downloads.pendingPlatforms.android',
  'desktop-macos': 'downloads.pendingPlatforms.desktop-macos',
  'desktop-linux': 'downloads.pendingPlatforms.desktop-linux',
  'desktop-windows': 'downloads.pendingPlatforms.desktop-windows',
};

/**
 * The URL of the manifest, under the export path of the application.
 *
 * WHY the base path matters: the application is exported under `/Phomu` on
 * GitHub Pages. A URL without the prefix is a 404 on the deployed site.
 */
export function manifestUrl(): string {
  return publicAssetPath(MANIFEST_PATH);
}

/**
 * Reads the manifest of the download area.
 *
 * @throws {Error} When the manifest is not reachable.
 */
export async function loadManifest(): Promise<DownloadManifest> {
  const response = await fetch(manifestUrl());
  if (!response.ok) {
    throw new Error(`The manifest could not be loaded (${response.status})`);
  }
  return (await response.json()) as DownloadManifest;
}

/**
 * Every published package of the download area, with the release it belongs to.
 *
 * WHY the packages are flattened: the page shows one list, and the tracks
 * are released separately — the television packages carry the tag `tv-…`, the
 * phone package the tag `android-…`. A reader has to see which release a
 * package comes from, so the release travels with the package.
 *
 * @param {DownloadManifest} manifest - The manifest of the download area.
 * @returns {object[]} The packages with their release.
 */
export function publishedPackages(
  manifest: DownloadManifest
): { package: DownloadPackage; release: DownloadRelease }[] {
  return manifest.releases.flatMap((release) =>
    release.packages.map((entry) => ({ package: entry, release }))
  );
}

/**
 * The URL of the release page of a tag.
 */
export function releasePageUrl(tag: string): string {
  return `${REPOSITORY_URL}/releases/tag/${encodeURIComponent(tag)}`;
}

/**
 * The URL of an installation instruction of the documentation.
 *
 * WHY the path becomes a URL: the manifest names the guide inside the
 * repository ("docs/guides/INSTALL-SMART-TV.md#…"). The reader needs the
 * rendered document, not a file of the working tree.
 */
export function installationUrl(installation: string): string {
  const [file, anchor] = installation.split('#');
  const page = `${REPOSITORY_URL}/blob/main/${file}`;
  return anchor ? `${page}#${anchor}` : page;
}
