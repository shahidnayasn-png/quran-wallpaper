import { Platform } from 'react-native';
import QuranWallpaperModule from '../../modules/quran-wallpaper';
import { TOPIC_CATEGORIES } from '../constants/topics';
import { getDatabase } from '../database/quranDb';
import {
  AppSettings,
  Ayah,
  NativeCapabilities,
  WallpaperItem,
  WallpaperStyleConfig,
} from '../types';
import { ensureWallpaperLocalFile } from './wallpaperStorage';

function buildTopicRefsJson(settings: AppSettings): string {
  if (settings.verseFilter.type !== 'topic') return '[]';
  const topicId = settings.verseFilter.topicId;
  const topic = TOPIC_CATEGORIES.find((t) => t.id === topicId);
  return JSON.stringify(topic?.references ?? []);
}

async function resolveDatabasePath(): Promise<string> {
  try {
    const db = await getDatabase();
    return db.databasePath ?? '';
  } catch {
    return '';
  }
}

export function getNativeCapabilities(): NativeCapabilities & {
  isIgnoringBatteryOptimizations?: boolean;
  isSetWallpaperAllowed?: boolean;
} {
  if (Platform.OS !== 'android') {
    return {
      platform: Platform.OS === 'ios' ? 'ios' : 'web',
      nativeModuleAvailable: false,
      supportsLockScreenDestination: false,
      supportsScreenWakeReceiver: false,
      androidSdkInt: 0,
      manufacturer: Platform.OS,
      limitationNote:
        'Automatic lock-screen wallpaper updates via WallpaperManager require an Android development or production build.',
    };
  }

  if (!QuranWallpaperModule) {
    return {
      platform: 'android',
      nativeModuleAvailable: false,
      supportsLockScreenDestination: false,
      supportsScreenWakeReceiver: false,
      androidSdkInt: 0,
      manufacturer: 'Android',
      limitationNote:
        'Native Kotlin QuranWallpaperModule is not loaded in this runtime (such as Expo Go). Build with EAS Build / Expo Prebuild to enable Android lock-screen integration.',
    };
  }

  try {
    return QuranWallpaperModule.getCapabilities();
  } catch {
    return {
      platform: 'android',
      nativeModuleAvailable: false,
      supportsLockScreenDestination: false,
      supportsScreenWakeReceiver: false,
      androidSdkInt: 0,
      manufacturer: 'Android',
      limitationNote: 'Unable to query Android WallpaperManager capabilities.',
    };
  }
}

export async function syncNativeLockScreenConfig(params: {
  settings: AppSettings;
  style: WallpaperStyleConfig;
  wallpaper: WallpaperItem | null;
  currentAyah: Ayah | null;
}): Promise<boolean> {
  if (Platform.OS !== 'android' || !QuranWallpaperModule) {
    return false;
  }

  const localPath = params.wallpaper ? await ensureWallpaperLocalFile(params.wallpaper) : '';
  const dbPath = await resolveDatabasePath();

  return QuranWallpaperModule.syncConfig({
    lockScreenEnabled: params.settings.lockScreenEnabled,
    verseChangeFrequency: params.settings.verseChangeFrequency,
    wallpaperChangeFrequency: params.settings.wallpaperChangeFrequency,
    wallpaperDestination: params.settings.wallpaperDestination,
    wallpaperPath: localPath,
    databasePath: dbPath,
    filterType: params.settings.verseFilter.type,
    filterSurahId: params.settings.verseFilter.type === 'surah' ? params.settings.verseFilter.surahId : 0,
    topicAyahRefsJson: buildTopicRefsJson(params.settings),
    recentAvoidCount: params.settings.recentAvoidCount,
    currentAyahId: params.currentAyah?.id ?? 1,
    style: params.style as unknown as Record<string, unknown>,
  });
}

export async function applyQuranWallpaperNow(params: {
  settings: AppSettings;
  style: WallpaperStyleConfig;
  wallpaper: WallpaperItem;
  ayah: Ayah;
}): Promise<{ applied: boolean; renderedUri?: string; reason?: string }> {
  const localPath = await ensureWallpaperLocalFile(params.wallpaper);

  if (Platform.OS !== 'android' || !QuranWallpaperModule) {
    return {
      applied: false,
      reason:
        'Native WallpaperManager is available on Android development/production builds. Your design and verse selection are saved locally.',
    };
  }

  const dbPath = await resolveDatabasePath();
  const res = await QuranWallpaperModule.applyWallpaperNow({
    lockScreenEnabled: params.settings.lockScreenEnabled,
    verseChangeFrequency: params.settings.verseChangeFrequency,
    wallpaperChangeFrequency: params.settings.wallpaperChangeFrequency,
    wallpaperDestination: params.settings.wallpaperDestination,
    wallpaperPath: localPath,
    databasePath: dbPath,
    filterType: params.settings.verseFilter.type,
    filterSurahId: params.settings.verseFilter.type === 'surah' ? params.settings.verseFilter.surahId : 0,
    topicAyahRefsJson: buildTopicRefsJson(params.settings),
    recentAvoidCount: params.settings.recentAvoidCount,
    currentAyahId: params.ayah.id,
    style: params.style as unknown as Record<string, unknown>,
  });

  return {
    applied: res.applied,
    renderedUri: res.renderedUri,
  };
}

export function getSyncedNativeState(): {
  currentAyahId: number;
  wallpaperPath: string;
  lastChangeTimestampMs: number;
  lockScreenEnabled: boolean;
} | null {
  if (Platform.OS !== 'android' || !QuranWallpaperModule) return null;
  try {
    return QuranWallpaperModule.getSyncedNativeState();
  } catch {
    return null;
  }
}

export function openAndroidBatterySettings(): boolean {
  if (Platform.OS !== 'android' || !QuranWallpaperModule) return false;
  return QuranWallpaperModule.openBatteryOptimizationSettings();
}

export function openAndroidNotificationSettings(): boolean {
  if (Platform.OS !== 'android' || !QuranWallpaperModule) return false;
  return QuranWallpaperModule.openAppNotificationSettings();
}

export function openAndroidWallpaperSettings(): boolean {
  if (Platform.OS !== 'android' || !QuranWallpaperModule) return false;
  return QuranWallpaperModule.openWallpaperSettings();
}

export function subscribeToNativeVerseRotations(
  listener: (event: { ayahId: number; wallpaperPath: string }) => void
): () => void {
  if (Platform.OS !== 'android' || !QuranWallpaperModule?.addListener) {
    return () => {};
  }
  const sub = QuranWallpaperModule.addListener('onVerseRotated', listener);
  return () => sub.remove();
}
