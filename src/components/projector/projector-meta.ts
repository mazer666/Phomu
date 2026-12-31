/**
 * Projector metadata and translation helpers.
 *
 * Colour per mode and static, spoiler-free labels for modes and round phases.
 */
import type { TFunction } from 'i18next';

/** Colour per mode — pure design, no text. */
export const MODE_META: Record<string, { color: string }> = {
  timeline: { color: '#22d3ee' },
  'hint-master': { color: '#c4b5fd' },
  lyrics: { color: '#fb923c' },
  'vibe-check': { color: '#34d399' },
  survivor: { color: '#f87171' },
  'cover-confusion': { color: '#e879f9' },
};

export const FALLBACK_META = { color: '#fff' };

/** Name and short description of the active mode (static, spoiler-free). */
export function getModeTexts(
  mode: string,
  t: TFunction
): { name: string; description: string } {
  switch (mode) {
    case 'timeline':
      return {
        name: t('modes.timeline.name'),
        description: t('modes.timeline.description'),
      };
    case 'hint-master':
      return {
        name: t('modes.hint-master.name'),
        description: t('modes.hint-master.description'),
      };
    case 'lyrics':
      return {
        name: t('modes.lyrics.name'),
        description: t('modes.lyrics.description'),
      };
    case 'vibe-check':
      return {
        name: t('modes.vibe-check.name'),
        description: t('modes.vibe-check.description'),
      };
    case 'survivor':
      return {
        name: t('modes.survivor.name'),
        description: t('modes.survivor.description'),
      };
    case 'cover-confusion':
      return {
        name: t('modes.cover-confusion.name'),
        description: t('modes.cover-confusion.description'),
      };
    default:
      return { name: mode, description: '' };
  }
}

/** Label of the current round phase. */
export function getPhaseLabel(phase: string, t: TFunction): string {
  switch (phase) {
    case 'drawing':
      return t('projector.phase.drawing');
    case 'question':
      return t('projector.phase.question');
    case 'locked-in':
      return t('projector.phase.lockedIn');
    case 'reveal':
      return t('projector.phase.reveal');
    case 'scoring':
      return t('projector.phase.scoring');
    case 'gameover':
      return t('projector.phase.gameover');
    default:
      return phase;
  }
}
