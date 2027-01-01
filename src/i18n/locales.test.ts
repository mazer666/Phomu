/**
 * Locale catalogue — parity and the translations of the removed placebo.
 *
 * WHY this file exists: the placebo controls of GAP-019 / GAP-020 were
 * removed from the interface, but their translations stayed in the locale
 * files. A translation that no text of the interface can reach is dead
 * weight — and it invites the setting to come back. The keys below are
 * gone for good; this test pins that they stay gone and that both
 * languages carry the same keys.
 */
import { describe, expect, it } from 'vitest';

import de from './locales/de.json';
import en from './locales/en.json';

/**
 * The translations of the placebo controls (GAP-019, GAP-020):
 *
 * - the override governance, the hint release policy and the AI queue
 *   strategy were never enforced — there are no roles and no AI hint
 *   generation in the product,
 * - the governance label of the reveal power menu named a mode that
 *   nobody applied,
 * - the description of the governance section announced all three.
 */
const REMOVED_PLACEBO_KEYS = [
  'settings.governance.overrideLabel',
  'settings.governance.hintPolicyLabel',
  'settings.governance.aiStrategyLabel',
  'settings.governance.optionHost',
  'settings.governance.optionCoHost',
  'settings.governance.optionMajority',
  'settings.governance.optionAutoPublish',
  'settings.governance.optionManualReview',
  'settings.governance.optionQueueRetry',
  'settings.governance.optionFailFast',
  'settings.sections.governanceDescription',
  'game.reveal.governance',
  'game.reveal.governanceHost',
  'game.reveal.governanceCoHost',
  'game.reveal.governanceMajority',
] as const;

/**
 * Flattens a nested resource tree into the dot paths i18next resolves.
 * @param object the resource tree
 * @param prefix the path of the parent node
 * @param out the collected dot paths
 * @returns the dot paths of the tree
 */
function flatten(
  object: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {}
): Record<string, string> {
  for (const [key, value] of Object.entries(object)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      flatten(value as Record<string, unknown>, path, out);
    } else {
      out[path] = String(value);
    }
  }
  return out;
}

describe('locale catalogues', () => {
  it('carry the same keys in German and in English', () => {
    const deKeys = Object.keys(flatten(de)).sort();
    const enKeys = Object.keys(flatten(en)).sort();

    expect(enKeys).toEqual(deKeys);
  });

  it('do not carry the translations of the removed placebo settings', () => {
    const deKeys = Object.keys(flatten(de));
    const enKeys = Object.keys(flatten(en));

    for (const key of REMOVED_PLACEBO_KEYS) {
      expect(deKeys).not.toContain(key);
      expect(enKeys).not.toContain(key);
    }
  });
});
