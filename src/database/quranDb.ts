import * as SQLite from 'expo-sqlite';
import {
  AppSettings,
  Ayah,
  DatabaseValidationReport,
  Surah,
  WallpaperItem,
  WallpaperStyleConfig,
} from '../types';
import { BUNDLED_WALLPAPERS } from '../constants/wallpapers';
import { DEFAULT_WALLPAPER_STYLE } from '../constants/fonts';
import {
  DATABASE_NAME,
  EXPECTED_AYAH_COUNT,
  EXPECTED_SURAH_COUNT,
  SCHEMA_SQL,
} from './schema';
import { QuranDatasetShape, validateSQLiteDatabase } from './validator';

export type InitProgressCallback = (progress: number, message: string) => void;

let dbInstance: SQLite.SQLiteDatabase | null = null;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  lockScreenEnabled: false,
  verseChangeFrequency: 'screen_wake',
  wallpaperChangeFrequency: 'fixed',
  wallpaperDestination: 'lock',
  themeMode: 'light',
  defaultTranslation: 'en.sahih',
  notificationsEnabled: false,
  reminderHour: 7,
  reminderMinute: 30,
  verseFilter: { type: 'all' },
  recentAvoidCount: 50,
};

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync(DATABASE_NAME);
    await dbInstance.execAsync(SCHEMA_SQL);
    const cols = await dbInstance.getAllAsync<{ name: string }>('PRAGMA table_info(ayahs)');
    if (cols.some((c) => c.name === 'arabic_text')) {
      await dbInstance.execAsync(
        `PRAGMA foreign_keys = OFF; DROP TABLE IF EXISTS ayahs; PRAGMA foreign_keys = ON; ${SCHEMA_SQL}`
      );
    }
  }
  return dbInstance;
}

export async function initializeQuranDatabase(
  onProgress?: InitProgressCallback
): Promise<DatabaseValidationReport> {
  onProgress?.(0.05, 'Opening offline Quran database...');
  const db = await getDatabase();

  const existingReport = await validateSQLiteDatabase(db);
  if (!existingReport.isValid) {
    onProgress?.(0.15, 'Loading verified Quran dataset (114 Surahs, 6,236 Ayahs)...');
    const dataset: QuranDatasetShape = require('../assets/quran/quran-data.json');

    await db.withTransactionAsync(async () => {
      await db.execAsync('DELETE FROM ayahs; DELETE FROM surahs;');

      for (const s of dataset.surahs) {
        await db.runAsync(
          `INSERT INTO surahs (id, name_arabic, name_english, english_translation, total_ayahs, revelation_type)
           VALUES (?, ?, ?, ?, ?, ?)`,
          s.id,
          s.nameArabic,
          s.nameEnglish,
          s.englishTranslation,
          s.totalAyahs,
          s.revelationType
        );
      }

      onProgress?.(0.3, 'Installing 6,236 Quranic verses...');
      const chunkSize = 250;
      for (let i = 0; i < dataset.ayahs.length; i += chunkSize) {
        const chunk = dataset.ayahs.slice(i, i + chunkSize);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?)').join(', ');
        const values: Array<string | number> = [];
        for (const a of chunk) {
          values.push(
            a.id,
            a.surahId,
            a.ayahNumber,
            a.englishTranslation,
            a.juzNumber
          );
        }
        await db.runAsync(
          `INSERT INTO ayahs (id, surah_id, ayah_number, english_translation, juz_number)
           VALUES ${placeholders}`,
          ...values
        );
        const pct = 0.3 + 0.55 * Math.min(1, (i + chunk.length) / dataset.ayahs.length);
        onProgress?.(pct, `Installing verses (${Math.min(i + chunk.length, dataset.ayahs.length)}/${EXPECTED_AYAH_COUNT})...`);
      }
    });
  }

  onProgress?.(0.88, 'Preparing curated wallpaper gallery...');
  await seedBundledWallpapers(db);

  onProgress?.(0.94, 'Verifying Quran database integrity...');
  const finalReport = await validateSQLiteDatabase(db);
  if (!finalReport.isValid) {
    throw new Error(`Quran database validation failed: ${finalReport.errors.join(' ')}`);
  }

  onProgress?.(1, 'Quran database verified (114 Surahs, 6,236 Ayahs).');
  return finalReport;
}

async function seedBundledWallpapers(db: SQLite.SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const wp of BUNDLED_WALLPAPERS) {
      await db.runAsync(
        `INSERT OR IGNORE INTO wallpapers (
          id, image_path, wallpaper_name, wallpaper_category,
          is_favorite, is_imported, is_downloaded, bundled_key, created_at
        ) VALUES (?, ?, ?, ?, 0, 0, 1, ?, ?)`,
        wp.id,
        `bundled://${wp.id}`,
        wp.name,
        wp.category,
        wp.id,
        now
      );
    }
  });
}

export async function rebuildAndValidateQuranDatabase(
  onProgress?: InitProgressCallback
): Promise<DatabaseValidationReport> {
  const db = await getDatabase();
  await db.execAsync('DELETE FROM ayahs; DELETE FROM surahs;');
  return initializeQuranDatabase(onProgress);
}

export async function getAllSurahs(): Promise<Surah[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    name_arabic: string;
    name_english: string;
    english_translation: string;
    total_ayahs: number;
    revelation_type: string;
  }>('SELECT * FROM surahs ORDER BY id ASC');

  return rows.map((r) => ({
    id: r.id,
    nameArabic: r.name_arabic,
    nameEnglish: r.name_english,
    englishTranslation: r.english_translation,
    totalAyahs: r.total_ayahs,
    revelationType: r.revelation_type,
  }));
}

export async function getSurahById(surahId: number): Promise<Surah | null> {
  const db = await getDatabase();
  const r = await db.getFirstAsync<{
    id: number;
    name_arabic: string;
    name_english: string;
    english_translation: string;
    total_ayahs: number;
    revelation_type: string;
  }>('SELECT * FROM surahs WHERE id = ?', surahId);

  if (!r) return null;
  return {
    id: r.id,
    nameArabic: r.name_arabic,
    nameEnglish: r.name_english,
    englishTranslation: r.english_translation,
    totalAyahs: r.total_ayahs,
    revelationType: r.revelation_type,
  };
}

export async function getAyahsBySurah(surahId: number): Promise<Ayah[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    surah_id: number;
    ayah_number: number;
    english_translation: string;
    juz_number: number;
    name_english: string;
  }>(
    `SELECT a.*, s.name_english
     FROM ayahs a
     JOIN surahs s ON a.surah_id = s.id
     WHERE a.surah_id = ?
     ORDER BY a.ayah_number ASC`,
    surahId
  );

  return rows.map(mapAyahRow);
}

export async function getAyahByReference(surahId: number, ayahNumber: number): Promise<Ayah | null> {
  const db = await getDatabase();
  const r = await db.getFirstAsync<{
    id: number;
    surah_id: number;
    ayah_number: number;
    english_translation: string;
    juz_number: number;
    name_english: string;
  }>(
    `SELECT a.*, s.name_english
     FROM ayahs a
     JOIN surahs s ON a.surah_id = s.id
     WHERE a.surah_id = ? AND a.ayah_number = ?`,
    surahId,
    ayahNumber
  );
  return r ? mapAyahRow(r) : null;
}

export async function getAyahById(ayahId: number): Promise<Ayah | null> {
  const db = await getDatabase();
  const r = await db.getFirstAsync<{
    id: number;
    surah_id: number;
    ayah_number: number;
    english_translation: string;
    juz_number: number;
    name_english: string;
  }>(
    `SELECT a.*, s.name_english
     FROM ayahs a
     JOIN surahs s ON a.surah_id = s.id
     WHERE a.id = ?`,
    ayahId
  );
  return r ? mapAyahRow(r) : null;
}

export async function searchAyahs(query: string, limit = 40): Promise<Ayah[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const db = await getDatabase();
  const like = `%${trimmed}%`;
  const rows = await db.getAllAsync<{
    id: number;
    surah_id: number;
    ayah_number: number;
    english_translation: string;
    juz_number: number;
    name_english: string;
  }>(
    `SELECT a.*, s.name_english
     FROM ayahs a
     JOIN surahs s ON a.surah_id = s.id
     WHERE a.english_translation LIKE ? OR s.name_english LIKE ?
     ORDER BY a.id ASC
     LIMIT ?`,
    like,
    like,
    limit
  );
  return rows.map(mapAyahRow);
}

export async function getFavoriteAyahs(): Promise<Ayah[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    surah_id: number;
    ayah_number: number;
    english_translation: string;
    juz_number: number;
    name_english: string;
  }>(
    `SELECT a.*, s.name_english
     FROM favorites f
     JOIN ayahs a ON f.ayah_id = a.id
     JOIN surahs s ON a.surah_id = s.id
     ORDER BY f.created_at DESC`
  );
  return rows.map(mapAyahRow);
}

export async function getFavoriteAyahIds(): Promise<number[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ ayah_id: number }>('SELECT ayah_id FROM favorites');
  return rows.map((r) => r.ayah_id);
}

export async function addFavoriteAyah(ayahId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR IGNORE INTO favorites (ayah_id, created_at) VALUES (?, ?)',
    ayahId,
    new Date().toISOString()
  );
}

export async function removeFavoriteAyah(ayahId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM favorites WHERE ayah_id = ?', ayahId);
}

export async function recordRecentVerse(ayahId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO recent_verses (ayah_id, displayed_at) VALUES (?, ?)',
    ayahId,
    new Date().toISOString()
  );
  await db.runAsync(
    `DELETE FROM recent_verses WHERE id NOT IN (
      SELECT id FROM recent_verses ORDER BY displayed_at DESC LIMIT 500
    )`
  );
}

export async function getRecentAyahIds(limit = 50): Promise<number[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ ayah_id: number }>(
    'SELECT ayah_id FROM recent_verses ORDER BY displayed_at DESC LIMIT ?',
    limit
  );
  return rows.map((r) => r.ayah_id);
}

export async function getAllWallpapers(): Promise<WallpaperItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    image_path: string;
    wallpaper_name: string;
    wallpaper_category: string;
    is_favorite: number;
    is_imported: number;
    is_downloaded: number;
    bundled_key: string | null;
    created_at: string;
  }>('SELECT * FROM wallpapers ORDER BY is_imported DESC, created_at ASC');

  return rows.map((r) => ({
    id: r.id,
    imagePath: r.image_path,
    wallpaperName: r.wallpaper_name,
    wallpaperCategory: r.wallpaper_category as WallpaperItem['wallpaperCategory'],
    isFavorite: r.is_favorite === 1,
    isImported: r.is_imported === 1,
    isDownloaded: r.is_downloaded === 1,
    bundledKey: r.bundled_key ?? undefined,
    createdAt: r.created_at,
  }));
}

export async function upsertWallpaper(item: WallpaperItem): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR REPLACE INTO wallpapers (
      id, image_path, wallpaper_name, wallpaper_category,
      is_favorite, is_imported, is_downloaded, bundled_key, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    item.id,
    item.imagePath,
    item.wallpaperName,
    item.wallpaperCategory,
    item.isFavorite ? 1 : 0,
    item.isImported ? 1 : 0,
    item.isDownloaded ? 1 : 0,
    item.bundledKey ?? null,
    item.createdAt
  );
}

export async function setWallpaperFavorite(id: string, isFavorite: boolean): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE wallpapers SET is_favorite = ? WHERE id = ?', isFavorite ? 1 : 0, id);
}

export async function updateWallpaperDownloadPath(
  id: string,
  localPath: string,
  isDownloaded: boolean
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE wallpapers SET image_path = ?, is_downloaded = ? WHERE id = ?',
    localPath,
    isDownloaded ? 1 : 0,
    id
  );
}

export async function deleteWallpaperRecord(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM wallpapers WHERE id = ?', id);
}

export async function getSettingValue(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ setting_value: string }>(
    'SELECT setting_value FROM settings WHERE setting_key = ?',
    key
  );
  return row?.setting_value ?? null;
}

export async function setSettingValue(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)',
    key,
    value
  );
}

export async function loadPersistedSettings(): Promise<AppSettings> {
  const raw = await getSettingValue('app_settings');
  if (!raw) return DEFAULT_APP_SETTINGS;
  try {
    return { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export async function savePersistedSettings(settings: AppSettings): Promise<void> {
  await setSettingValue('app_settings', JSON.stringify(settings));
}

export async function loadPersistedStyleConfig(): Promise<WallpaperStyleConfig> {
  const raw = await getSettingValue('wallpaper_style');
  if (!raw) return DEFAULT_WALLPAPER_STYLE;
  try {
    return { ...DEFAULT_WALLPAPER_STYLE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_WALLPAPER_STYLE;
  }
}

export async function savePersistedStyleConfig(style: WallpaperStyleConfig): Promise<void> {
  await setSettingValue('wallpaper_style', JSON.stringify(style));
}

function mapAyahRow(r: {
  id: number;
  surah_id: number;
  ayah_number: number;
  english_translation: string;
  juz_number: number;
  name_english?: string;
}): Ayah {
  return {
    id: r.id,
    surahId: r.surah_id,
    ayahNumber: r.ayah_number,
    englishTranslation: r.english_translation,
    juzNumber: r.juz_number,
    surahNameEnglish: r.name_english,
  };
}

export { EXPECTED_AYAH_COUNT, EXPECTED_SURAH_COUNT };
