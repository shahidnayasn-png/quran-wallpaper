import path from 'node:path';
import type { EnglishFontId, PresetLayoutId, WallpaperStyleConfig } from '../types/index.ts';

export const ENGLISH_FONT_OPTIONS: Array<{
  id: EnglishFontId;
  label: string;
  subtitle: string;
  cssFamily: string;
  fontFile: string;
}> = [
  {
    id: 'playfair',
    label: 'Playfair Display',
    subtitle: 'Editorial high-contrast serif',
    cssFamily: 'Playfair Display',
    fontFile: 'PlayfairDisplay_400Regular.ttf',
  },
  {
    id: 'lora',
    label: 'Lora',
    subtitle: 'Warm contemplative book serif',
    cssFamily: 'Lora',
    fontFile: 'Lora_400Regular.ttf',
  },
  {
    id: 'inter',
    label: 'Inter',
    subtitle: 'Clean minimalist sans-serif',
    cssFamily: 'Inter',
    fontFile: 'Inter_400Regular.ttf',
  },
];

export function resolveFontFilePath(fontsDir: string, fontFile: string): string {
  return path.join(fontsDir, fontFile);
}

export function getEnglishFontSpec(id: EnglishFontId) {
  return ENGLISH_FONT_OPTIONS.find((f) => f.id === id) ?? ENGLISH_FONT_OPTIONS[1];
}

export const DEFAULT_WALLPAPER_STYLE: WallpaperStyleConfig = {
  englishFontSize: 18,
  englishFont: 'lora',
  textColor: '#F6F1E6',
  textAlignment: 'center',
  textPosition: 'center',
  verticalOffsetPercent: 0,
  lineSpacing: 1.5,
  textBackgroundOpacity: 0.36,
  showReference: true,
  shadowEnabled: true,
  presetId: 'centered',
};

export const WALLPAPER_PRESETS: Array<{
  id: PresetLayoutId;
  label: string;
  description: string;
  config: Partial<WallpaperStyleConfig>;
}> = [
  {
    id: 'centered',
    label: 'Centered',
    description: 'Balanced central composition',
    config: {
      englishFontSize: 18,
      englishFont: 'lora',
      textColor: '#F6F1E6',
      textAlignment: 'center',
      textPosition: 'center',
      verticalOffsetPercent: 0,
      lineSpacing: 1.5,
      textBackgroundOpacity: 0.36,
      showReference: true,
      shadowEnabled: true,
    },
  },
  {
    id: 'top-aligned',
    label: 'Top Aligned',
    description: 'Clean upper canvas framing',
    config: {
      englishFontSize: 17,
      englishFont: 'inter',
      textColor: '#F4F6F5',
      textAlignment: 'center',
      textPosition: 'top',
      verticalOffsetPercent: 0,
      lineSpacing: 1.4,
      textBackgroundOpacity: 0.3,
      showReference: true,
      shadowEnabled: true,
    },
  },
  {
    id: 'bottom-aligned',
    label: 'Bottom Aligned',
    description: 'Leaves lock-screen clock clear',
    config: {
      englishFontSize: 17,
      englishFont: 'inter',
      textColor: '#F8F4EC',
      textAlignment: 'center',
      textPosition: 'bottom',
      verticalOffsetPercent: 0,
      lineSpacing: 1.45,
      textBackgroundOpacity: 0.45,
      showReference: true,
      shadowEnabled: true,
    },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Pure typography, no backdrop box',
    config: {
      englishFontSize: 18,
      englishFont: 'inter',
      textColor: '#FFFFFF',
      textAlignment: 'center',
      textPosition: 'center',
      verticalOffsetPercent: 4,
      lineSpacing: 1.4,
      textBackgroundOpacity: 0,
      showReference: true,
      shadowEnabled: true,
    },
  },
  {
    id: 'elegant',
    label: 'Elegant',
    description: 'Gold & cream editorial serif',
    config: {
      englishFontSize: 20,
      englishFont: 'playfair',
      textColor: '#F3E7CD',
      textAlignment: 'center',
      textPosition: 'center',
      verticalOffsetPercent: 2,
      lineSpacing: 1.6,
      textBackgroundOpacity: 0.42,
      showReference: true,
      shadowEnabled: true,
    },
  },
  {
    id: 'classic-islamic',
    label: 'Classic Islamic',
    description: 'Traditional manuscript framing',
    config: {
      englishFontSize: 19,
      englishFont: 'lora',
      textColor: '#F9F3E3',
      textAlignment: 'center',
      textPosition: 'center',
      verticalOffsetPercent: 0,
      lineSpacing: 1.65,
      textBackgroundOpacity: 0.55,
      showReference: true,
      shadowEnabled: true,
    },
  },
];
