import type { ThemeMode } from '../types/index.ts';

export interface AppThemeColors {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  gold: string;
  goldSoft: string;
  beige: string;
  cream: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnPrimary: string;
  border: string;
  borderSubtle: string;
  danger: string;
  success: string;
  warning: string;
  tabBarBackground: string;
  overlayScrim: string;
}

export const LIGHT_THEME: AppThemeColors = {
  mode: 'light',
  background: '#FBF8F1', // Warm cream
  surface: '#FFFFFF',
  surfaceElevated: '#F4EFE4', // Warm beige tint
  surfaceMuted: '#EDE5D5',
  primary: '#0F5E43', // Emerald green
  primaryDeep: '#093B2A', // Deep forest green
  primarySoft: '#E3F0EA',
  gold: '#C49A45', // Burnished gold accent
  goldSoft: '#F6EED9',
  beige: '#E8DEC8',
  cream: '#FBF8F1',
  textPrimary: '#111A16',
  textSecondary: '#41524A',
  textMuted: '#73827A',
  textOnPrimary: '#FBF8F1',
  border: '#DFD5C0',
  borderSubtle: '#ECE4D3',
  danger: '#B63D3D',
  success: '#16794F',
  warning: '#B57B1B',
  tabBarBackground: '#FFFFFF',
  overlayScrim: 'rgba(9, 24, 18, 0.62)',
};

export const DARK_THEME: AppThemeColors = {
  mode: 'dark',
  background: '#080D0B', // Deep obsidian forest black
  surface: '#101A16', // Deep forest card surface
  surfaceElevated: '#16241E',
  surfaceMuted: '#1E3028',
  primary: '#1E8A63', // Luminous emerald
  primaryDeep: '#0B3A29',
  primarySoft: '#133327',
  gold: '#D7B05C', // Warm gold accent
  goldSoft: '#2D2412',
  beige: '#CBBFA6',
  cream: '#F5EFE2',
  textPrimary: '#F4EFE4',
  textSecondary: '#B9C4BC',
  textMuted: '#7B8B82',
  textOnPrimary: '#FBF8F1',
  border: '#22342C',
  borderSubtle: '#192721',
  danger: '#E06464',
  success: '#34B37D',
  warning: '#E2A83B',
  tabBarBackground: '#0C1411',
  overlayScrim: 'rgba(4, 8, 6, 0.78)',
};

export function resolveTheme(mode: ThemeMode, systemColorScheme: 'light' | 'dark' | null | undefined): AppThemeColors {
  if (mode === 'dark') return DARK_THEME;
  if (mode === 'light') return LIGHT_THEME;
  return systemColorScheme === 'dark' ? DARK_THEME : LIGHT_THEME;
}

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;
