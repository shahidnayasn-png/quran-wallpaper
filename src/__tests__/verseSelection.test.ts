jest.mock('../database/quranDb', () => ({}));
jest.mock('expo-asset', () => ({ Asset: { fromModule: jest.fn() } }));
jest.mock('expo-file-system', () => ({
  Directory: jest.fn(),
  File: jest.fn(),
  Paths: { document: 'file:///mock/doc' },
}));
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('../constants/wallpapers', () => ({
  BUNDLED_WALLPAPERS: [],
  BUNDLED_WALLPAPER_ASSET_MAP: {},
}));

import { WALLPAPER_PRESETS } from '../constants/fonts';
import { DARK_THEME, LIGHT_THEME, resolveTheme } from '../constants/theme';
import { selectNonRepeatingAyahId } from '../services/verseSelectionEngine';
import { isSupportedWallpaperUri } from '../services/wallpaperStorage';

describe('Verse Selection Engine', () => {
  test('avoids immediate current ayah and recent ayahs', () => {
    const chosen = selectNonRepeatingAyahId([1, 2, 3, 4, 5], [1, 2, 3], 4, () => 0);
    expect(chosen).toBe(5);
  });

  test('falls back cleanly when all candidates are recent, avoiding current ayah', () => {
    const chosen = selectNonRepeatingAyahId([10, 11, 12], [10, 11, 12], 10, () => 0);
    expect(chosen).not.toBe(10);
    expect([11, 12]).toContain(chosen);
  });
});

describe('Wallpaper Format Validation', () => {
  test('accepts JPG, JPEG, PNG, and WebP images', () => {
    expect(isSupportedWallpaperUri('file:///photo.jpg')).toBe(true);
    expect(isSupportedWallpaperUri('file:///photo.JPEG')).toBe(true);
    expect(isSupportedWallpaperUri('file:///art.png')).toBe(true);
    expect(isSupportedWallpaperUri('file:///wall.webp')).toBe(true);
    expect(isSupportedWallpaperUri('content://media/picker/123', 'image/webp')).toBe(true);
  });

  test('rejects unsupported formats', () => {
    expect(isSupportedWallpaperUri('file:///doc.pdf', 'application/pdf')).toBe(false);
  });
});

describe('Design System & Presets', () => {
  test('provides all 6 required wallpaper layout presets', () => {
    expect(WALLPAPER_PRESETS.map((p) => p.id)).toEqual([
      'centered',
      'top-aligned',
      'bottom-aligned',
      'minimal',
      'elegant',
      'classic-islamic',
    ]);
  });

  test('resolves light, dark, and system themes accurately', () => {
    expect(resolveTheme('light', 'dark')).toBe(LIGHT_THEME);
    expect(resolveTheme('dark', 'light')).toBe(DARK_THEME);
    expect(resolveTheme('system', 'dark')).toBe(DARK_THEME);
    expect(resolveTheme('system', 'light')).toBe(LIGHT_THEME);
  });
});
