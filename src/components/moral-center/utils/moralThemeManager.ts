import { useState, useEffect } from 'react';

export type MoralThemeMode = 'family' | 'thai-modern';

export interface MoralThemeOption {
  id: MoralThemeMode;
  name: string;
  enName: string;
  tagline: string;
  icon: string;
  primaryColor: string;
  accentColor: string;
}

const DEFAULT_THEME: MoralThemeMode = 'thai-modern';

export const MORAL_THEME_OPTIONS: MoralThemeOption[] = [
  {
    id: 'thai-modern',
    name: 'Thai Modern',
    enName: 'Thai Modern (MDC)',
    tagline: 'สไตล์ไทยโมเดิร์น ทางการ สดใส เรียบหรู ตามแบบฉบับ MDC ศูนย์คุณธรรม',
    icon: '🏛️',
    primaryColor: '#3f62d3',
    accentColor: '#4575ff'
  }
];

const THEME_STORAGE_KEY = 'moral_center_theme_mode_v2';
const THEME_EVENT_NAME = 'moral-theme-change';

/**
 * Always locks the platform theme to 'thai-modern', clearing any legacy theme value.
 */
export function getStoredMoralTheme(): MoralThemeMode {
  if (typeof window !== 'undefined') {
    try {
      if (localStorage.getItem(THEME_STORAGE_KEY) !== DEFAULT_THEME) {
        localStorage.setItem(THEME_STORAGE_KEY, DEFAULT_THEME);
      }
    } catch {
      // Ignore storage errors
    }
  }
  return DEFAULT_THEME;
}

/**
 * Always persists and applies the single locked 'thai-modern' theme.
 */
export function setStoredMoralTheme(_theme: MoralThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, DEFAULT_THEME);
  } catch {
    // Ignore storage errors
  }

  document.documentElement.setAttribute('data-moral-theme', DEFAULT_THEME);
  if (document.body) {
    document.body.setAttribute('data-moral-theme', DEFAULT_THEME);
  }

  window.dispatchEvent(new CustomEvent(THEME_EVENT_NAME, { detail: DEFAULT_THEME }));
}

// Ensure DOM has locked theme attribute immediately on load
if (typeof window !== 'undefined') {
  const initialTheme = getStoredMoralTheme();
  document.documentElement.setAttribute('data-moral-theme', initialTheme);
  if (document.body) {
    document.body.setAttribute('data-moral-theme', initialTheme);
  }
}

/**
 * React hook for consuming the locked 'thai-modern' theme.
 */
export function useMoralTheme() {
  const [theme] = useState<MoralThemeMode>(() => getStoredMoralTheme());

  useEffect(() => {
    const current = getStoredMoralTheme();
    document.documentElement.setAttribute('data-moral-theme', current);
    if (document.body) {
      document.body.setAttribute('data-moral-theme', current);
    }
  }, []);

  const setTheme = (_newTheme: MoralThemeMode) => {
    setStoredMoralTheme(DEFAULT_THEME);
  };

  const toggleTheme = () => {
    setStoredMoralTheme(DEFAULT_THEME);
  };

  return {
    theme: DEFAULT_THEME,
    isThaiModern: true,
    isFamily: false,
    setTheme,
    toggleTheme,
    options: MORAL_THEME_OPTIONS,
    rawTheme: theme
  };
}
