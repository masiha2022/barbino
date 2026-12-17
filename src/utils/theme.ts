export type AppThemeKey = 'mineral' | 'barbie' | 'athletic';

export interface AppThemeConfig {
  key: AppThemeKey;
  label: string;
  primary: string;
  primaryHover: string;
  tint: string;
  dark: string;
  accentLight: string;
}

export const APP_THEMES: Record<AppThemeKey, AppThemeConfig> = {
  mineral: {
    key: 'mineral',
    label: 'مینیمال سبز زمردی',
    primary: '#0A6650',
    primaryHover: '#085341',
    tint: '#E4F3EE',
    dark: '#0F1B18',
    accentLight: '#7CE8C6',
  },
  barbie: {
    key: 'barbie',
    label: 'لوکس باربی (صورتی + طلایی)',
    primary: '#DB2777',
    primaryHover: '#BE185D',
    tint: '#FDF2F8',
    dark: '#1A0F16',
    accentLight: '#F9A8D4',
  },
  athletic: {
    key: 'athletic',
    label: 'ورزشی مدرن',
    primary: '#1D4ED8',
    primaryHover: '#1E40AF',
    tint: '#DBEAFE',
    dark: '#0F172A',
    accentLight: '#93C5FD',
  },
};

const THEME_STORAGE_KEY = 'barbibash_theme_v1';
const DARK_MODE_STORAGE_KEY = 'barbibash_dark_mode_v1';

export function loadSavedTheme(): AppThemeKey {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'barbie' || val === 'athletic' || val === 'mineral') return val;
  } catch {
    // Ignore storage errors
  }
  return 'mineral';
}

export function saveThemePreference(theme: AppThemeKey): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedDarkMode(): boolean {
  try {
    return localStorage.getItem(DARK_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveDarkModePreference(enabled: boolean): void {
  try {
    localStorage.setItem(DARK_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function applyThemeToDocument(theme: AppThemeKey, darkMode: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.mode = darkMode ? 'dark' : 'light';
}
