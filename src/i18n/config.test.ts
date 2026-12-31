import { describe, expect, it } from 'vitest';

import { PHOMU_CONFIG } from '@/config/game-config';

import i18n, { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './config';

describe('i18n config', () => {
  it('derives DEFAULT_LANGUAGE and SUPPORTED_LANGUAGES from PHOMU_CONFIG', () => {
    expect(DEFAULT_LANGUAGE).toBe(PHOMU_CONFIG.DEFAULT_LANGUAGE);
    expect(SUPPORTED_LANGUAGES).toEqual(PHOMU_CONFIG.SUPPORTED_LANGUAGES);
  });

  it('configures i18n fallbackLng and supportedLngs from PHOMU_CONFIG', () => {
    expect(i18n.options.fallbackLng).toEqual([PHOMU_CONFIG.DEFAULT_LANGUAGE]);
    expect(i18n.options.supportedLngs).toEqual(
      expect.arrayContaining(PHOMU_CONFIG.SUPPORTED_LANGUAGES)
    );
  });
});
