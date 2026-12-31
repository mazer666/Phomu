/**
 * The catalogue the core plays with — and the song of the fixture.
 *
 * WHY the built file: it is the catalogue the core draws from, so the song
 * of a test is a song the core can draw.
 *
 * WHY a fixture and not a random draw: the test has to know which song is
 * on the table — otherwise it cannot name the strings that must not appear
 * on the second screen.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** A song of the catalogue, as the built catalogue holds it. */
export interface CatalogueSong {
  id: string;
  title: string;
  artist: string;
  year: number;
  packs: string[];
  supportedModes: string[];
  links?: {
    youtube?: string;
    youtubeAlternatives?: string[];
  };
}

/**
 * The pack that provides the eras of the timeline.
 *
 * WHY a narrow pack: the eras of the timeline are the years of the songs of
 * the pack — a pack of the nineties carries no song of 1985. The year of the
 * song of the fixture can therefore not be an era.
 */
export const ERA_PACK = '90s Unplugged';

/**
 * Reads the catalogue the core plays with — the built file.
 *
 * @returns The songs of the catalogue
 */
export function readCatalogue(): CatalogueSong[] {
  const file = path.resolve(
    __dirname,
    '..',
    '..',
    'public',
    'data',
    'catalogue.json.gz'
  );
  const raw = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  return (JSON.parse(raw) as { songs: CatalogueSong[] }).songs;
}

/**
 * Reads the text of the interface of the product.
 *
 * WHY the text matters: a title that is a word of the interface would be
 * found on the screen for a reason that has nothing to do with the song —
 * the test would report a leak that is not one.
 *
 * @returns The translated texts of the product
 */
export function readInterfaceText(): string {
  const locales = path.resolve(__dirname, '..', '..', 'src', 'i18n', 'locales');
  return ['en.json', 'de.json']
    .map((file) => fs.readFileSync(path.join(locales, file), 'utf8'))
    .join('\n');
}

/**
 * Counts how often every title of the catalogue appears.
 *
 * @param catalogue - The songs of the catalogue
 * @returns The number of the songs per title
 */
function countTitles(catalogue: CatalogueSong[]): Map<string, number> {
  const titleCount = new Map<string, number>();
  for (const song of catalogue) {
    titleCount.set(song.title, (titleCount.get(song.title) ?? 0) + 1);
  }
  return titleCount;
}

/**
 * Picks the song of the fixture of a round.
 *
 * WHY the rules: the song has to support the timeline mode, its year must
 * not be one of the eras of the pack, its title has to be unique in the
 * catalogue (the search of the library finds exactly one card), it has to
 * carry a link of YouTube, and title, artist and year must not be words of
 * the interface.
 *
 * @param eraPack - The pack that provides the eras of the timeline
 * @returns The song of the fixture
 */
export function pickTimelineFixtureSong(eraPack: string = ERA_PACK): CatalogueSong {
  const catalogue = readCatalogue();
  const eraYears = new Set(
    catalogue
      .filter((song) => song.packs.includes(eraPack))
      .map((song) => song.year)
  );
  const interfaceText = readInterfaceText();
  const titleCount = countTitles(catalogue);
  const song = catalogue.find(
    (candidate) =>
      candidate.supportedModes.includes('timeline') &&
      !eraYears.has(candidate.year) &&
      (candidate.links?.youtube ?? '') !== '' &&
      titleCount.get(candidate.title) === 1 &&
      candidate.title.length >= 9 &&
      candidate.artist.length >= 9 &&
      !interfaceText.includes(candidate.title) &&
      !interfaceText.includes(candidate.artist) &&
      !interfaceText.includes(String(candidate.year))
  );
  if (!song) {
    throw new Error('the catalogue holds no song that fits the fixture of the round');
  }
  return song;
}
