import { describe, expect, it } from 'vitest';
import {
  isYoutubePlaceholder,
  isYoutubeUrl,
  isYoutubeVideoId,
  validateSongLinks,
  type ValidationIssue,
} from './validate-song-links';

describe('validate-song-links', () => {
  describe('isYoutubePlaceholder', () => {
    it('identifies TODO, empty, and PLACEHOLDER values', () => {
      expect(isYoutubePlaceholder('')).toBe(true);
      expect(isYoutubePlaceholder('PLACEHOLDER')).toBe(true);
      expect(isYoutubePlaceholder('TODO: verify video')).toBe(true);
    });

    it('returns false for real video IDs and URLs', () => {
      expect(isYoutubePlaceholder('dQw4w9WgXcQ')).toBe(false);
      expect(
        isYoutubePlaceholder('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
      ).toBe(false);
    });
  });

  describe('isYoutubeVideoId', () => {
    it('accepts 11-character alphanumeric, hyphen, and underscore IDs', () => {
      expect(isYoutubeVideoId('dQw4w9WgXcQ')).toBe(true);
      expect(isYoutubeVideoId('aB3_dE6-gH9')).toBe(true);
    });

    it('rejects IDs with wrong length or invalid characters', () => {
      expect(isYoutubeVideoId('short')).toBe(false);
      expect(isYoutubeVideoId('toolong12345')).toBe(false);
      expect(isYoutubeVideoId('dQw4w9WgXc!')).toBe(false);
      expect(isYoutubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe(false);
    });
  });

  describe('isYoutubeUrl', () => {
    it('accepts standard youtube.com and youtu.be URLs', () => {
      expect(isYoutubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
        true
      );
      expect(isYoutubeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
    });

    it('rejects non-YouTube URLs and bare IDs', () => {
      expect(isYoutubeUrl('dQw4w9WgXcQ')).toBe(false);
      expect(isYoutubeUrl('https://vimeo.com/123456')).toBe(false);
    });
  });

  describe('validateSongLinks', () => {
    function runValidation(linksRaw: unknown) {
      const errors: ValidationIssue[] = [];
      const warnings: ValidationIssue[] = [];
      validateSongLinks('song-1', linksRaw, errors, warnings);
      return { errors, warnings };
    }

    it('records an error when links object is missing or not an object', () => {
      for (const invalid of [undefined, null, 'not-an-object', 42]) {
        const { errors, warnings } = runValidation(invalid);
        expect(errors).toHaveLength(1);
        expect(errors[0]).toMatchObject({ songId: 'song-1', field: 'links' });
        expect(warnings).toHaveLength(0);
      }
    });

    it('records an error when links.youtube is missing or not a string', () => {
      expect(runValidation({}).errors[0]?.field).toBe('links.youtube');
      expect(runValidation({ youtube: null }).errors[0]?.field).toBe(
        'links.youtube'
      );
      expect(runValidation({ youtube: 123 }).errors[0]?.field).toBe(
        'links.youtube'
      );
    });

    it('records a warning for placeholder or unusual links.youtube values', () => {
      const placeholder = runValidation({ youtube: 'TODO: search' });
      expect(placeholder.errors).toHaveLength(0);
      expect(placeholder.warnings).toHaveLength(1);
      expect(placeholder.warnings[0]?.field).toBe('links.youtube');

      const unusual = runValidation({ youtube: 'not-a-valid-id' });
      expect(unusual.errors).toHaveLength(0);
      expect(unusual.warnings).toHaveLength(1);
      expect(unusual.warnings[0]?.field).toBe('links.youtube');
    });

    it('accepts valid YouTube ID and URL with no errors or warnings', () => {
      expect(runValidation({ youtube: 'dQw4w9WgXcQ' })).toEqual({
        errors: [],
        warnings: [],
      });
      expect(
        runValidation({
          youtube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        })
      ).toEqual({ errors: [], warnings: [] });
    });

    it('validates fallbackYoutubeId for non-string, placeholder, unusual, and valid values', () => {
      expect(
        runValidation({ youtube: 'dQw4w9WgXcQ', fallbackYoutubeId: 123 })
          .warnings[0]?.field
      ).toBe('links.fallbackYoutubeId');
      expect(
        runValidation({
          youtube: 'dQw4w9WgXcQ',
          fallbackYoutubeId: 'PLACEHOLDER',
        }).warnings[0]?.field
      ).toBe('links.fallbackYoutubeId');
      expect(
        runValidation({ youtube: 'dQw4w9WgXcQ', fallbackYoutubeId: 'bad' })
          .warnings[0]?.field
      ).toBe('links.fallbackYoutubeId');
      expect(
        runValidation({
          youtube: 'dQw4w9WgXcQ',
          fallbackYoutubeId: 'https://youtu.be/oHg5SJYRHA0',
        }).warnings
      ).toHaveLength(0);
    });

    it('validates youtubeAlternatives array and elements', () => {
      expect(
        runValidation({
          youtube: 'dQw4w9WgXcQ',
          youtubeAlternatives: 'not-array',
        }).warnings[0]?.field
      ).toBe('links.youtubeAlternatives');

      const itemWarnings = runValidation({
        youtube: 'dQw4w9WgXcQ',
        youtubeAlternatives: [
          'dQw4w9WgXcQ',
          '',
          'not-a-valid-id',
          'https://youtu.be/oHg5SJYRHA0',
        ],
      }).warnings;
      expect(itemWarnings.map((w) => w.field)).toEqual([
        'links.youtubeAlternatives[1]',
        'links.youtubeAlternatives[2]',
      ]);
    });

    it('validates spotify links', () => {
      expect(
        runValidation({ youtube: 'dQw4w9WgXcQ', spotify: '' }).warnings
      ).toHaveLength(0);
      expect(
        runValidation({ youtube: 'dQw4w9WgXcQ', spotify: 99 }).warnings[0]
          ?.field
      ).toBe('links.spotify');
      expect(
        runValidation({
          youtube: 'dQw4w9WgXcQ',
          spotify: 'https://example.com/track',
        }).warnings[0]?.field
      ).toBe('links.spotify');
      expect(
        runValidation({
          youtube: 'dQw4w9WgXcQ',
          spotify: 'spotify:track:4uLU6hMCjMI75M1A2tKUQC',
        }).warnings
      ).toHaveLength(0);
      expect(
        runValidation({
          youtube: 'dQw4w9WgXcQ',
          spotify: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
        }).warnings
      ).toHaveLength(0);
    });

    it('validates optional HTTP links (spotifyFreePreview, amazonMusic, amazonPrimePreview)', () => {
      for (const field of [
        'spotifyFreePreview',
        'amazonMusic',
        'amazonPrimePreview',
      ] as const) {
        expect(
          runValidation({ youtube: 'dQw4w9WgXcQ', [field]: '' }).warnings
        ).toHaveLength(0);
        expect(
          runValidation({ youtube: 'dQw4w9WgXcQ', [field]: 123 }).warnings[0]
            ?.field
        ).toBe(`links.${field}`);
        expect(
          runValidation({
            youtube: 'dQw4w9WgXcQ',
            [field]: 'ftp://invalid.example',
          }).warnings[0]?.field
        ).toBe(`links.${field}`);
        expect(
          runValidation({
            youtube: 'dQw4w9WgXcQ',
            [field]: 'https://music.example.com/preview',
          }).warnings
        ).toHaveLength(0);
      }
    });
  });
});
