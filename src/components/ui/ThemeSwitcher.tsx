'use client';

/**
 * ThemeSwitcher Component
 *
 * A row of buttons that lets the user switch between the 4 Phomu themes.
 * The active theme gets a highlighted border.
 */
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import { PHOMU_CONFIG, type ThemeName } from '@/config/game-config';
import { THEME_COLORS, THEME_LABEL_KEYS } from '@/config/themes';

/** Color dots representing each theme's primary color */

export default function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3">
      <span
        className="text-sm font-medium"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        {t('settings.theme')}
      </span>
      <div className="flex gap-2">
        {PHOMU_CONFIG.AVAILABLE_THEMES.map((themeName) => (
          <button
            key={themeName}
            onClick={() => setTheme(themeName)}
            title={t(THEME_LABEL_KEYS[themeName])}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label={t(THEME_LABEL_KEYS[themeName])}
            aria-pressed={theme === themeName}
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full transition-all"
              style={{
                backgroundColor: THEME_COLORS[themeName],
                border:
                  theme === themeName
                    ? '3px solid var(--color-text)'
                    : '3px solid transparent',
                transform: theme === themeName ? 'scale(1.15)' : 'scale(1)',
              }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
