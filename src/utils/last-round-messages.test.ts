import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LAST_ROUND_MESSAGES,
  pickLastRoundMessage,
} from './last-round-messages';

describe('LAST_ROUND_MESSAGES', () => {
  it('contains valid non-empty messages with allowed icon symbols', () => {
    expect(LAST_ROUND_MESSAGES.length).toBeGreaterThan(0);

    for (const msg of LAST_ROUND_MESSAGES) {
      expect(msg.headline.trim().length).toBeGreaterThan(0);
      expect(msg.subline.trim().length).toBeGreaterThan(0);
      expect(['flag', 'card', 'trophy']).toContain(msg.symbol);
    }
  });
});

describe('pickLastRoundMessage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the first message when Math.random returns 0', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(pickLastRoundMessage()).toEqual(LAST_ROUND_MESSAGES[0]);
  });

  it('returns the last message when Math.random approaches 1', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(pickLastRoundMessage()).toEqual(
      LAST_ROUND_MESSAGES[LAST_ROUND_MESSAGES.length - 1]
    );
  });

  it('always returns a message from LAST_ROUND_MESSAGES', () => {
    const picked = pickLastRoundMessage();
    expect(LAST_ROUND_MESSAGES).toContainEqual(picked);
  });
});
