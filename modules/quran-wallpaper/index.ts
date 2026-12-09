import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeCapabilitiesResult {
  platform: 'android';
  nativeModuleAvailable: boolean;
  supportsLockScreenDestination: boolean;
  supportsScreenWakeReceiver: boolean;
  isSetWallpaperAllowed: boolean;
  isWallpaperSupported: boolean;
  isIgnoringBatteryOptimizations: boolean;
  androidSdkInt: number;
  manufacturer: string;
  limitationNote: string | null;
}

export interface NativeSyncPayload {
  lockScreenEnabled: boolean;
  verseChangeFrequency: string;
  wallpaperChangeFrequency: string;
  wallpaperDestination: string;
  wallpaperPath: string;
  databasePath: string;
  filterType: string;
  filterSurahId: number;
  topicAyahRefsJson: string;
  recentAvoidCount: number;
  currentAyahId: number;
  style: Record<string, unknown>;
}

export interface QuranWallpaperNativeModule {
  getCapabilities(): NativeCapabilitiesResult;
  syncConfig(payload: NativeSyncPayload): Promise<boolean>;
  applyWallpaperNow(payload: NativeSyncPayload): Promise<{
    applied: boolean;
    renderedUri: string;
    ayahId: number;
  }>;
  rotateVerseNow(): Promise<{
    ayahId: number;
    renderedUri: string;
  }>;
  getSyncedNativeState(): {
    currentAyahId: number;
    wallpaperPath: string;
    lastChangeTimestampMs: number;
    lockScreenEnabled: boolean;
  };
  openBatteryOptimizationSettings(): boolean;
  openAppNotificationSettings(): boolean;
  openWallpaperSettings(): boolean;
  addListener?(eventName: 'onVerseRotated', listener: (event: { ayahId: number; wallpaperPath: string }) => void): { remove: () => void };
}

export default requireOptionalNativeModule<QuranWallpaperNativeModule>('QuranWallpaper');

