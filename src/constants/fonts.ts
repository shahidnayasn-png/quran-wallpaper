import { EnglishFontId, PresetLayoutId, WallpaperStyleConfig } from '../types';

export const BUNDLED_FONT_ASSETS = {
  PlayfairDisplay_400Regular: require('../assets/fonts/PlayfairDisplay_400Regular.ttf'),
  PlayfairDisplay_700Bold: require('../assets/fonts/PlayfairDisplay_700Bold.ttf'),
  Lora_400Regular: require('../assets/fonts/Lora_400Regular.ttf'),
  Lora_700Bold: require('../assets/fonts/Lora_700Bold.ttf'),
  Inter_400Regular: require('../assets/fonts/Inter_400Regular.ttf'),
  Inter_500Medium: require('../assets/fonts/Inter_500Medium.ttf'),
  Inter_600SemiBold: require('../assets/fonts/Inter_600SemiBold.ttf'),
  Inter_700Bold: require('../assets/fonts/Inter_700Bold.ttf'),
} as const;

export const ENGLISH_FONT_OPTIONS: Array<{
  id: EnglishFontId;
  label: string;
  subtitle: string;
  fontFamily: string;
  boldFontFamily: string;
  androidAssetFile: string;
}> = [
  {
    id: 'playfair',
    label: 'Playfair Display',
    subtitle: 'Editorial high-contrast serif',
    fontFamily: 'PlayfairDisplay_400Regular',
    boldFontFamily: 'PlayfairDisplay_700Bold',
    androidAssetFile: 'fonts/PlayfairDisplay_400Regular.ttf',
  },
  {
    id: 'lora',
    label: 'Lora',
    subtitle: 'Warm contemplative book serif',
    fontFamily: 'Lora_400Regular',
    boldFontFamily: 'Lora_700Bold',
    androidAssetFile: 'fonts/Lora_400Regular.ttf',
  },
  {
    id: 'inter',
    label: 'Inter',
    subtitle: 'Clean minimalist sans-serif',
    fontFamily: 'Inter_400Regular',
    boldFontFamily: 'Inter_600SemiBold',
    androidAssetFile: 'fonts/Inter_400Regular.ttf',
  },
];

export function getEnglishFontFamily(id: EnglishFontId): string {
  return ENGLISH_FONT_OPTIONS.find((f) => f.id === id)?.fontFamily ?? 'Lora_400Regular';
}

export function getAndroidEnglishFontAsset(id: EnglishFontId): string {
  return (
    ENGLISH_FONT_OPTIONS.find((f) => f.id === id)?.androidAssetFile ??
    'fonts/Lora_400Regular.ttf'
  );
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

export const TEXT_COLOR_SWATCHES = [
  { label: 'Pure White', value: '#FFFFFF' },
  { label: 'Warm Cream', value: '#F6F1E6' },
  { label: 'Burnished Gold', value: '#E8C97F' },
  { label: 'Soft Emerald', value: '#A7E3C6' },
  { label: 'Sand Beige', value: '#E4D4B4' },
  { label: 'Deep Charcoal', value: '#16201C' },
  { label: 'Forest Ink', value: '#0A3526' },
];
