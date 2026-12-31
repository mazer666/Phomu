import { describe, expect, it } from 'vitest';
import { MAX_QR_INTENT_LENGTH } from '@/config/security-limits';
import { parseQrIntent } from './qr-intent';

describe('parseQrIntent', () => {
  it('parses a player tag', () => {
    expect(parseQrIntent('@Alex')).toEqual({ kind: 'player', name: 'Alex' });
  });

  it('parses a pack intent', () => {
    expect(parseQrIntent('https://phomu.app/play?pack=global-hits')).toEqual({
      kind: 'pack',
      packId: 'global-hits',
    });
  });

  it('parses a session intent', () => {
    expect(parseQrIntent('https://phomu.app/play?session=ABCD')).toEqual({
      kind: 'session',
      sessionCode: 'ABCD',
    });
  });

  it('marks legacy song links as unsupported', () => {
    expect(parseQrIntent('https://phomu.app/play?id=song-123')).toEqual({
      kind: 'unsupported-song-link',
      songId: 'song-123',
    });
  });

  it('parses the deep link of the app like a web link', () => {
    expect(parseQrIntent('phomu://play?pack=global-hits')).toEqual({
      kind: 'pack',
      packId: 'global-hits',
    });
  });

  it('trims the player name around the tag', () => {
    expect(parseQrIntent('  @Alex  ')).toEqual({
      kind: 'player',
      name: 'Alex',
    });
  });

  it('reports a text that is not a URL as unknown', () => {
    expect(parseQrIntent('just some text')).toEqual({
      kind: 'unknown',
      raw: 'just some text',
    });
  });

  describe('refusals (negative cases)', () => {
    it('refuses a javascript: URL', () => {
      expect(
        parseQrIntent('javascript:alert(document.cookie)//?pack=global-hits')
      ).toBeNull();
    });

    it('refuses a data: URL', () => {
      expect(
        parseQrIntent('data:text/html,<script>alert(1)</script>?session=ABCD')
      ).toBeNull();
    });

    it('refuses a file: URL', () => {
      expect(parseQrIntent('file:///etc/passwd?pack=global-hits')).toBeNull();
    });

    it('refuses an http: URL', () => {
      expect(
        parseQrIntent('http://phomu.app/play?pack=global-hits')
      ).toBeNull();
    });

    it('refuses every scheme that is not https: or phomu:', () => {
      const schemes = [
        'ftp://phomu.app/play?pack=global-hits',
        'mailto:someone@example.com?pack=global-hits',
        'vbscript:msgbox(1)?pack=global-hits',
        'blob:https://phomu.app/abc?pack=global-hits',
      ];

      for (const scheme of schemes) {
        expect(parseQrIntent(scheme), scheme).toBeNull();
      }
    });

    it('refuses an oversized input', () => {
      const oversized = `https://phomu.app/play?session=${'A'.repeat(
        MAX_QR_INTENT_LENGTH
      )}`;
      expect(oversized.length).toBeGreaterThan(MAX_QR_INTENT_LENGTH);
      expect(parseQrIntent(oversized)).toBeNull();
    });

    it('accepts an input that is exactly at the limit', () => {
      const prefix = 'https://phomu.app/play?session=';
      const sessionCode = 'A'.repeat(MAX_QR_INTENT_LENGTH - prefix.length);
      const atTheLimit = `${prefix}${sessionCode}`;
      expect(atTheLimit.length).toBe(MAX_QR_INTENT_LENGTH);
      expect(parseQrIntent(atTheLimit)).toEqual({
        kind: 'session',
        sessionCode,
      });
    });

    it('refuses an empty player name', () => {
      expect(parseQrIntent('@')).toBeNull();
      expect(parseQrIntent('@   ')).toBeNull();
      expect(parseQrIntent('  @  ')).toBeNull();
    });

    it('refuses an empty player name instead of returning a nameless player', () => {
      expect(parseQrIntent('@')).not.toEqual({ kind: 'player', name: '' });
    });

    it('refuses an oversized player tag', () => {
      expect(parseQrIntent(`@${'A'.repeat(MAX_QR_INTENT_LENGTH)}`)).toBeNull();
    });

    it('refuses an empty input', () => {
      expect(parseQrIntent('')).toEqual({ kind: 'unknown', raw: '' });
    });
  });
});
