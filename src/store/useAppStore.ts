import { create } from 'zustand';
import { DEFAULT_WALLPAPER_STYLE } from '../constants/fonts';
import {
  addFavoriteAyah,
  DEFAULT_APP_SETTINGS,
  getAllSurahs,
  getAllWallpapers,
  getAyahById,
  getAyahByReference,
  getFavoriteAyahIds,
  getFavoriteAyahs,
  getSettingValue,
  initializeQuranDatabase,
  loadPersistedSettings,
  loadPersistedStyleConfig,
  rebuildAndValidateQuranDatabase,
  recordRecentVerse,
  removeFavoriteAyah,
  savePersistedSettings,
  savePersistedStyleConfig,
  setSettingValue,
  setWallpaperFavorite,
} from '../database/quranDb';
import {
  applyQuranWallpaperNow,
  getSyncedNativeState,
  syncNativeLockScreenConfig,
} from '../services/nativeWallpaperBridge';
import { scheduleDailyQuranReminder } from '../services/notificationService';
import { selectManualVerse, selectNextVerse } from '../services/verseSelectionEngine';
import {
  deleteImportedWallpaper,
  ensureWallpaperLocalFile,
  removeDownloadedCacheForBundled,
} from '../services/wallpaperStorage';
import {
  AppSettings,
  Ayah,
  DatabaseValidationReport,
  Surah,
  WallpaperItem,
  WallpaperStyleConfig,
} from '../types';

interface AppState {
  isInitialized: boolean;
  initProgress: number;
  initMessage: string;
  initError: string | null;

  validationReport: DatabaseValidationReport | null;
  surahs: Surah[];
  currentAyah: Ayah | null;
  favoriteAyahs: Ayah[];
  favoriteAyahIds: Set<number>;

  wallpapers: WallpaperItem[];
  activeWallpaperId: string;
  styleConfig: WallpaperStyleConfig;
  settings: AppSettings;

  isApplyingWallpaper: boolean;
  lastStatusBanner: string | null;

  initializeApp: () => Promise<void>;
  revalidateDatabase: () => Promise<DatabaseValidationReport>;
  changeVerse: () => Promise<Ayah | null>;
  setManualVerse: (surahId: number, ayahNumber: number) => Promise<Ayah | null>;
  toggleFavoriteAyah: (ayah: Ayah) => Promise<void>;

  selectWallpaper: (wallpaper: WallpaperItem) => Promise<void>;
  downloadWallpaper: (wallpaper: WallpaperItem) => Promise<void>;
  toggleFavoriteWallpaper: (wallpaper: WallpaperItem) => Promise<void>;
  addImportedWallpaper: (wallpaper: WallpaperItem, setActive?: boolean) => Promise<void>;
  removeImportedWallpaper: (wallpaper: WallpaperItem) => Promise<void>;
  clearBundledWallpaperDownload: (wallpaper: WallpaperItem) => Promise<void>;

  updateStyleConfig: (partial: Partial<WallpaperStyleConfig>) => Promise<void>;
  resetStyleConfig: () => Promise<void>;
  applyCurrentWallpaper: () => Promise<{ applied: boolean; reason?: string }>;

  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  syncFromNativeState: () => Promise<void>;
  clearStatusBanner: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  isInitialized: false,
  initProgress: 0,
  initMessage: 'Preparing Quranic Moments...',
  initError: null,

  validationReport: null,
  surahs: [],
  currentAyah: null,
  favoriteAyahs: [],
  favoriteAyahIds: new Set<number>(),

  wallpapers: [],
  activeWallpaperId: 'wp_geometric_emerald_gold',
  styleConfig: DEFAULT_WALLPAPER_STYLE,
  settings: DEFAULT_APP_SETTINGS,

  isApplyingWallpaper: false,
  lastStatusBanner: null,

  initializeApp: async () => {
    try {
      set({ initError: null, initProgress: 0.02, initMessage: 'Starting initialization...' });
      const report = await initializeQuranDatabase((progress, message) => {
        set({ initProgress: progress, initMessage: message });
      });

      const [surahs, wallpapers, settings, styleConfig, favIds, favAyahs] = await Promise.all([
        getAllSurahs(),
        getAllWallpapers(),
        loadPersistedSettings(),
        loadPersistedStyleConfig(),
        getFavoriteAyahIds(),
        getFavoriteAyahs(),
      ]);

      const storedWallpaperId = await getSettingValue('active_wallpaper_id');
      const activeWallpaperId =
        storedWallpaperId && wallpapers.some((w) => w.id === storedWallpaperId)
          ? storedWallpaperId
          : wallpapers[0]?.id ?? 'wp_geometric_emerald_gold';

      const nativeState = getSyncedNativeState();
      const storedAyahIdRaw = await getSettingValue('current_ayah_id');
      const preferredAyahId =
        nativeState?.currentAyahId && nativeState.currentAyahId > 0
          ? nativeState.currentAyahId
          : storedAyahIdRaw
          ? Number(storedAyahIdRaw)
          : null;

      let currentAyah: Ayah | null = preferredAyahId ? await getAyahById(preferredAyahId) : null;
      if (!currentAyah) {
        currentAyah = await getAyahByReference(94, 6);
        if (currentAyah) {
          await recordRecentVerse(currentAyah.id);
          await setSettingValue('current_ayah_id', String(currentAyah.id));
        }
      }

      set({
        isInitialized: true,
        initProgress: 1,
        initMessage: 'Ready',
        validationReport: report,
        surahs,
        wallpapers,
        activeWallpaperId,
        styleConfig,
        settings,
        currentAyah,
        favoriteAyahIds: new Set(favIds),
        favoriteAyahs: favAyahs,
      });

      const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? null;
      await syncNativeLockScreenConfig({
        settings,
        style: styleConfig,
        wallpaper: activeWp,
        currentAyah,
      }).catch(() => false);
    } catch (err) {
      set({
        initError: err instanceof Error ? err.message : 'Failed to initialize offline Quran database.',
      });
    }
  },

  revalidateDatabase: async () => {
    const report = await rebuildAndValidateQuranDatabase((progress, message) => {
      set({ initProgress: progress, initMessage: message });
    });
    const surahs = await getAllSurahs();
    set({ validationReport: report, surahs });
    return report;
  },

  changeVerse: async () => {
    const { settings, currentAyah, wallpapers, activeWallpaperId, styleConfig } = get();
    const next = await selectNextVerse(
      settings.verseFilter,
      currentAyah?.id ?? null,
      settings.recentAvoidCount,
      true
    );
    if (!next) return null;

    await setSettingValue('current_ayah_id', String(next.id));
    set({ currentAyah: next });

    const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? wallpapers[0];
    if (settings.lockScreenEnabled && activeWp) {
      await applyQuranWallpaperNow({
        settings,
        style: styleConfig,
        wallpaper: activeWp,
        ayah: next,
      }).catch(() => undefined);
    } else if (activeWp) {
      await syncNativeLockScreenConfig({
        settings,
        style: styleConfig,
        wallpaper: activeWp,
        currentAyah: next,
      }).catch(() => undefined);
    }
    return next;
  },

  setManualVerse: async (surahId, ayahNumber) => {
    const { settings, wallpapers, activeWallpaperId, styleConfig } = get();
    const ayah = await selectManualVerse(surahId, ayahNumber);
    if (!ayah) return null;

    await setSettingValue('current_ayah_id', String(ayah.id));
    set({ currentAyah: ayah });

    const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? wallpapers[0];
    if (settings.lockScreenEnabled && activeWp) {
      await applyQuranWallpaperNow({
        settings,
        style: styleConfig,
        wallpaper: activeWp,
        ayah,
      }).catch(() => undefined);
    } else if (activeWp) {
      await syncNativeLockScreenConfig({
        settings,
        style: styleConfig,
        wallpaper: activeWp,
        currentAyah: ayah,
      }).catch(() => undefined);
    }
    return ayah;
  },

  toggleFavoriteAyah: async (ayah) => {
    const currentSet = new Set(get().favoriteAyahIds);
    if (currentSet.has(ayah.id)) {
      await removeFavoriteAyah(ayah.id);
      currentSet.delete(ayah.id);
    } else {
      await addFavoriteAyah(ayah.id);
      currentSet.add(ayah.id);
    }
    const favAyahs = await getFavoriteAyahs();
    set({ favoriteAyahIds: currentSet, favoriteAyahs: favAyahs });
  },

  selectWallpaper: async (wallpaper) => {
    await ensureWallpaperLocalFile(wallpaper);
    await setSettingValue('active_wallpaper_id', wallpaper.id);
    const refreshed = await getAllWallpapers();
    set({ activeWallpaperId: wallpaper.id, wallpapers: refreshed });

    const { settings, styleConfig, currentAyah } = get();
    if (settings.lockScreenEnabled && currentAyah) {
      const target = refreshed.find((w) => w.id === wallpaper.id) ?? wallpaper;
      await applyQuranWallpaperNow({
        settings,
        style: styleConfig,
        wallpaper: target,
        ayah: currentAyah,
      }).catch(() => undefined);
    } else {
      await syncNativeLockScreenConfig({
        settings,
        style: styleConfig,
        wallpaper: refreshed.find((w) => w.id === wallpaper.id) ?? wallpaper,
        currentAyah,
      }).catch(() => undefined);
    }
  },

  downloadWallpaper: async (wallpaper) => {
    await ensureWallpaperLocalFile(wallpaper);
    const refreshed = await getAllWallpapers();
    set({
      wallpapers: refreshed,
      lastStatusBanner: `Saved "${wallpaper.wallpaperName}" for offline use.`,
    });
  },

  toggleFavoriteWallpaper: async (wallpaper) => {
    await setWallpaperFavorite(wallpaper.id, !wallpaper.isFavorite);
    const refreshed = await getAllWallpapers();
    set({ wallpapers: refreshed });
  },

  addImportedWallpaper: async (wallpaper, setActive = true) => {
    if (setActive) {
      await setSettingValue('active_wallpaper_id', wallpaper.id);
    }
    const refreshed = await getAllWallpapers();
    set({
      wallpapers: refreshed,
      activeWallpaperId: setActive ? wallpaper.id : get().activeWallpaperId,
    });
    if (setActive) {
      const { settings, styleConfig, currentAyah } = get();
      await syncNativeLockScreenConfig({
        settings,
        style: styleConfig,
        wallpaper,
        currentAyah,
      }).catch(() => undefined);
    }
  },

  removeImportedWallpaper: async (wallpaper) => {
    await deleteImportedWallpaper(wallpaper);
    const refreshed = await getAllWallpapers();
    let nextActiveId = get().activeWallpaperId;
    if (nextActiveId === wallpaper.id) {
      nextActiveId = refreshed[0]?.id ?? 'wp_geometric_emerald_gold';
      await setSettingValue('active_wallpaper_id', nextActiveId);
    }
    set({ wallpapers: refreshed, activeWallpaperId: nextActiveId });
  },

  clearBundledWallpaperDownload: async (wallpaper) => {
    await removeDownloadedCacheForBundled(wallpaper);
    const refreshed = await getAllWallpapers();
    set({ wallpapers: refreshed });
  },

  updateStyleConfig: async (partial) => {
    const next = { ...get().styleConfig, ...partial };
    set({ styleConfig: next });
    await savePersistedStyleConfig(next);

    const { settings, wallpapers, activeWallpaperId, currentAyah } = get();
    const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? null;
    await syncNativeLockScreenConfig({
      settings,
      style: next,
      wallpaper: activeWp,
      currentAyah,
    }).catch(() => undefined);
  },

  resetStyleConfig: async () => {
    set({ styleConfig: DEFAULT_WALLPAPER_STYLE });
    await savePersistedStyleConfig(DEFAULT_WALLPAPER_STYLE);

    const { settings, wallpapers, activeWallpaperId, currentAyah } = get();
    const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? null;
    await syncNativeLockScreenConfig({
      settings,
      style: DEFAULT_WALLPAPER_STYLE,
      wallpaper: activeWp,
      currentAyah,
    }).catch(() => undefined);
  },

  applyCurrentWallpaper: async () => {
    const { wallpapers, activeWallpaperId, currentAyah, settings, styleConfig } = get();
    const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? wallpapers[0];
    if (!activeWp || !currentAyah) {
      return { applied: false, reason: 'No active wallpaper or verse selected.' };
    }
    set({ isApplyingWallpaper: true });
    try {
      const result = await applyQuranWallpaperNow({
        settings,
        style: styleConfig,
        wallpaper: activeWp,
        ayah: currentAyah,
      });
      set({
        isApplyingWallpaper: false,
        lastStatusBanner: result.applied
          ? `Applied to ${settings.wallpaperDestination === 'both' ? 'Lock & Home screens' : settings.wallpaperDestination === 'home' ? 'Home screen' : 'Lock screen'}.`
          : result.reason ?? 'Wallpaper configuration saved.',
      });
      return result;
    } catch (err) {
      set({ isApplyingWallpaper: false });
      return {
        applied: false,
        reason: err instanceof Error ? err.message : 'Failed to apply wallpaper.',
      };
    }
  },

  updateSettings: async (partial) => {
    const next = { ...get().settings, ...partial };
    set({ settings: next });
    await savePersistedSettings(next);

    if (
      'notificationsEnabled' in partial ||
      'reminderHour' in partial ||
      'reminderMinute' in partial ||
      'verseFilter' in partial
    ) {
      await scheduleDailyQuranReminder({
        enabled: next.notificationsEnabled,
        hour: next.reminderHour,
        minute: next.reminderMinute,
        filter: next.verseFilter,
      }).catch(() => undefined);
    }

    const { wallpapers, activeWallpaperId, styleConfig, currentAyah } = get();
    const activeWp = wallpapers.find((w) => w.id === activeWallpaperId) ?? null;
    await syncNativeLockScreenConfig({
      settings: next,
      style: styleConfig,
      wallpaper: activeWp,
      currentAyah,
    }).catch(() => undefined);

    if (partial.lockScreenEnabled === true && activeWp && currentAyah) {
      await applyQuranWallpaperNow({
        settings: next,
        style: styleConfig,
        wallpaper: activeWp,
        ayah: currentAyah,
      }).catch(() => undefined);
    }
  },

  syncFromNativeState: async () => {
    const nativeState = getSyncedNativeState();
    if (!nativeState || nativeState.currentAyahId <= 0) return;
    const currentId = get().currentAyah?.id;
    if (nativeState.currentAyahId !== currentId) {
      const ayah = await getAyahById(nativeState.currentAyahId);
      if (ayah) {
        await setSettingValue('current_ayah_id', String(ayah.id));
        set({ currentAyah: ayah });
      }
    }
  },

  clearStatusBanner: () => set({ lastStatusBanner: null }),
}));
