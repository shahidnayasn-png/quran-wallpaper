export type ThemeMode = 'light' | 'dark' | 'system';

export type EnglishFontId = 'playfair' | 'lora' | 'inter';

export type TextAlignment = 'left' | 'center' | 'right';
export type VerticalPosition = 'top' | 'center' | 'bottom';

export type PresetLayoutId =
  | 'centered'
  | 'top-aligned'
  | 'bottom-aligned'
  | 'minimal'
  | 'elegant'
  | 'classic-islamic';

export type VerseChangeFrequency =
  | 'screen_wake'
  | 'every_30_min'
  | 'every_hour'
  | 'daily'
  | 'manual';

export type WallpaperChangeFrequency =
  | 'fixed'
  | 'daily'
  | 'screen_wake';

export type WallpaperDestination = 'lock' | 'desktop' | 'both';

export type WallpaperCategory =
  | 'Nature'
  | 'Mountains'
  | 'Ocean'
  | 'Sky'
  | 'Sunset'
  | 'Night sky'
  | 'Mosques'
  | 'Islamic architecture'
  | 'Islamic geometric patterns'
  | 'Minimalist backgrounds'
  | 'Dark backgrounds'
  | 'Abstract backgrounds'
  | 'Imported';

export interface Surah {
  id: number;
  nameArabic: string;
  nameEnglish: string;
  englishTranslation: string;
  totalAyahs: number;
  revelationType: string;
}

export interface Ayah {
  id: number;
  surahId: number;
  ayahNumber: number;
  englishTranslation: string;
  juzNumber: number;
  surahNameEnglish?: string;
}

export interface WallpaperItem {
  id: string;
  imagePath: string;
  publicUrl: string;
  wallpaperName: string;
  wallpaperCategory: WallpaperCategory;
  isFavorite: boolean;
  isImported: boolean;
  isDownloaded: boolean;
  filename: string;
  createdAt: string;
}

export interface WallpaperStyleConfig {
  englishFontSize: number;
  englishFont: EnglishFontId;
  textColor: string;
  textAlignment: TextAlignment;
  textPosition: VerticalPosition;
  verticalOffsetPercent: number;
  lineSpacing: number;
  textBackgroundOpacity: number;
  showReference: boolean;
  shadowEnabled: boolean;
  presetId: PresetLayoutId | 'custom';
}

export interface TopicCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  references: Array<{ surahId: number; ayahNumber: number }>;
}

export type VerseSourceFilter =
  | { type: 'all' }
  | { type: 'surah'; surahId: number }
  | { type: 'topic'; topicId: string }
  | { type: 'favorites' };

export interface DatabaseValidationReport {
  isValid: boolean;
  surahCount: number;
  ayahCount: number;
  expectedSurahCount: number;
  expectedAyahCount: number;
  duplicateAyahIds: number;
  duplicateSurahAyahPairs: number;
  missingEnglishCount: number;
  invalidReferenceCount: number;
  surahTotalMismatches: number;
  validatedAt: string;
  errors: string[];
}

export interface AppSettings {
  autoUpdateEnabled: boolean;
  verseChangeFrequency: VerseChangeFrequency;
  wallpaperChangeFrequency: WallpaperChangeFrequency;
  wallpaperDestination: WallpaperDestination;
  themeMode: ThemeMode;
  defaultTranslation: 'en.sahih';
  notificationsEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  verseFilter: VerseSourceFilter;
  recentAvoidCount: number;
}

export interface SystemCapabilities {
  platform: string;
  nodeVersion: string;
  sqliteEngine: string;
  powershellAvailable: boolean;
  supportsDesktopWallpaper: boolean;
  supportsLockScreenWallpaper: boolean;
  supportsSessionSwitchWatcher: boolean;
  limitationNote: string | null;
}
