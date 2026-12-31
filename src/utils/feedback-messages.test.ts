import { describe, expect, it } from 'vitest';
import {
  CORRECT_MESSAGES,
  WRONG_MESSAGES,
  getSpicyColor,
  getSpicyMessage,
  hashSeed,
  pickDeterministic,
} from './feedback-messages';

describe('CORRECT_MESSAGES and WRONG_MESSAGES', () => {
  it('each contain at least 100 non-empty feedback quips', () => {
    expect(CORRECT_MESSAGES.length).toBeGreaterThanOrEqual(100);
    expect(WRONG_MESSAGES.length).toBeGreaterThanOrEqual(100);

    for (const message of CORRECT_MESSAGES) {
      expect(typeof message).toBe('string');
      expect(message.trim().length).toBeGreaterThan(0);
    }

    for (const message of WRONG_MESSAGES) {
      expect(typeof message).toBe('string');
      expect(message.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('hashSeed', () => {
  it('returns 0 for an empty string', () => {
    expect(hashSeed('')).toBe(0);
  });

  it('returns a deterministic unsigned 32-bit integer', () => {
    const first = hashSeed('song-42-round-3');
    const second = hashSeed('song-42-round-3');

    expect(first).toBe(second);
    expect(Number.isInteger(first)).toBe(true);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThanOrEqual(0xffffffff);
  });

  it('handles unicode characters and distinguishes different seeds', () => {
    const hashA = hashSeed('Känguru-Überraschung');
    const hashB = hashSeed('Känguru-Überraschung-2');

    expect(hashA).toBeGreaterThan(0);
    expect(hashA).not.toBe(hashB);
  });
});

describe('pickDeterministic', () => {
  it('returns null when items is empty', () => {
    expect(pickDeterministic([], 'any-seed')).toBeNull();
  });

  it('always returns the sole element for a single-item array', () => {
    expect(pickDeterministic(['only-one'], 'seed-a')).toBe('only-one');
    expect(pickDeterministic(['only-one'], 'seed-b')).toBe('only-one');
  });

  it('deterministically selects an item from multi-element arrays', () => {
    const pool = ['alpha', 'beta', 'gamma', 'delta'];
    const picked = pickDeterministic(pool, 'round-7');

    expect(pool).toContain(picked);
    expect(pickDeterministic(pool, 'round-7')).toBe(picked);

    const seen = new Set(
      Array.from({ length: 40 }, (_, i) => pickDeterministic(pool, `seed-${i}`))
    );
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('getSpicyMessage', () => {
  it('returns a deterministic message from CORRECT_MESSAGES when isCorrect is true', () => {
    const msg = getSpicyMessage(true, 'round-1');
    expect(CORRECT_MESSAGES).toContain(msg);
    expect(getSpicyMessage(true, 'round-1')).toBe(msg);
  });

  it('returns a deterministic message from WRONG_MESSAGES when isCorrect is false', () => {
    const msg = getSpicyMessage(false, 'round-1');
    expect(WRONG_MESSAGES).toContain(msg);
    expect(getSpicyMessage(false, 'round-1')).toBe(msg);
  });

  it('handles an empty seed string without throwing', () => {
    expect(CORRECT_MESSAGES).toContain(getSpicyMessage(true, ''));
    expect(WRONG_MESSAGES).toContain(getSpicyMessage(false, ''));
  });
});

describe('getSpicyColor', () => {
  const expectedCorrectColors = [
    'var(--color-success)',
    'var(--color-secondary)',
    'var(--color-accent)',
  ];
  const expectedWrongColors = [
    'var(--color-error)',
    'var(--color-warning, var(--color-error))',
  ];

  it('returns a deterministic success-palette CSS variable when isCorrect is true', () => {
    const color = getSpicyColor(true, 'round-5');
    expect(expectedCorrectColors).toContain(color);
    expect(getSpicyColor(true, 'round-5')).toBe(color);
  });

  it('returns a deterministic error-palette CSS variable when isCorrect is false', () => {
    const color = getSpicyColor(false, 'round-5');
    expect(expectedWrongColors).toContain(color);
    expect(getSpicyColor(false, 'round-5')).toBe(color);
  });

  it('can select across all configured palette entries', () => {
    const correctSeen = new Set(
      Array.from({ length: 30 }, (_, i) => getSpicyColor(true, `c-${i}`))
    );
    const wrongSeen = new Set(
      Array.from({ length: 30 }, (_, i) => getSpicyColor(false, `w-${i}`))
    );

    expect(correctSeen.size).toBe(expectedCorrectColors.length);
    expect(wrongSeen.size).toBe(expectedWrongColors.length);
  });
});
