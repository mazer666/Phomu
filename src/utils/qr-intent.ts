/**
 * The intent of a scanned QR code.
 *
 * WHY the parser is strict: the content of a QR code is an untrusted
 * input. It comes from a camera, from a physical card, from a link that
 * somebody sent. Everything that is parsed here ends up in the lobby, in
 * a link or in a name — so the parser only accepts what the product
 * actually uses and refuses everything else (LOBBY-018, SEC-005).
 *
 * The refusals are `null`: "this input carries no usable intent".
 */
import {
  ALLOWED_QR_INTENT_PROTOCOLS,
  MAX_QR_INTENT_LENGTH,
} from '@/config/security-limits';

export type QrIntent =
  | { kind: 'player'; name: string }
  | { kind: 'session'; sessionCode: string }
  | { kind: 'pack'; packId: string }
  | { kind: 'unsupported-song-link'; songId: string }
  | { kind: 'unknown'; raw: string };

function safeParseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/**
 * Whether the URL has a scheme that the product accepts.
 *
 * @param url The parsed URL.
 * @returns `true` when the scheme is `https:` or `phomu:`.
 */
function hasAllowedProtocol(url: URL): boolean {
  return (ALLOWED_QR_INTENT_PROTOCOLS as readonly string[]).includes(
    url.protocol
  );
}

/**
 * Parses the content of a scanned QR code.
 *
 * @param raw The scanned text.
 * @returns The intent of the input, or `null` when the input is refused
 *   (too long, an empty player name, or a URL with a scheme that the
 *   product does not accept).
 */
export function parseQrIntent(raw: string): QrIntent | null {
  // WHY the bound comes first: an oversized payload is refused before it
  // is looked at, trimmed or parsed.
  if (raw.length > MAX_QR_INTENT_LENGTH) {
    return null;
  }

  const trimmed = raw.trim();

  if (trimmed.startsWith('@')) {
    const name = trimmed.slice(1).trim();
    // WHY the empty name is refused: `@` alone would add a player without
    // a name — a ghost in the lobby that nobody can address.
    if (!name) {
      return null;
    }
    return { kind: 'player', name };
  }

  const url = safeParseUrl(trimmed);
  if (!url) {
    return { kind: 'unknown', raw: trimmed };
  }

  // WHY the scheme is checked: `javascript:`, `data:`, `file:` and `http:`
  // are not links of the product. A card with such a scheme carries no
  // intent and must not reach the lobby as one.
  if (!hasAllowedProtocol(url)) {
    return null;
  }

  const sessionCode = url.searchParams.get('session');
  if (sessionCode) {
    return { kind: 'session', sessionCode };
  }

  const packId = url.searchParams.get('pack');
  if (packId) {
    return { kind: 'pack', packId };
  }

  const legacySongId = url.searchParams.get('id');
  if (legacySongId) {
    return { kind: 'unsupported-song-link', songId: legacySongId };
  }

  return { kind: 'unknown', raw: trimmed };
}
