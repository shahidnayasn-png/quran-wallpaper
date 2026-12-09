import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { DEFAULT_WALLPAPER_STYLE } from '../constants/fonts.ts';
import { BUNDLED_WALLPAPERS } from '../constants/wallpapers.ts';
import type {
  AppSettings,
  Ayah,
  DatabaseValidationReport,
  Surah,
  WallpaperItem,
  WallpaperStyleConfig,
} from '../types/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
export const DATA_DIR = path.join(PROJECT_ROOT, 'data');
export const DEFAULT_DB_PATH = path.join(DATA_DIR, 'quranic_moments.db');
export const QURAN_DATASET_PATH = path.join(PROJECT_ROOT, 'src', 'assets', 'quran', 'quran-data.json');
export const BUNDLED_WALLPAPERS_DIR = path.join(PROJECT_ROOT, 'src', 'assets', 'wallpapers');
export const DOWNLOADED_WALLPAPERS_DIR = path.join(DATA_DIR, 'wallpapers', 'downloaded');
export const IMPORTED_WALLPAPERS_DIR = path.join(DATA_DIR, 'wallpapers', 'imported');
export const RENDERED_WALLPAPERS_DIR = path.join(DATA_DIR, 'rendered');

export const EXPECTED_SURAH_COUNT = 114;
export const EXPECTED_AYAH_COUNT = 6236;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  autoUpdateEnabled: false,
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

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS surahs (
  id INTEGER PRIMARY KEY NOT NULL,
  name_arabic TEXT NOT NULL,
  name_english TEXT NOT NULL,
  english_translation TEXT NOT NULL DEFAULT '',
  total_ayahs INTEGER NOT NULL,
  revelation_type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ayahs (
  id INTEGER PRIMARY KEY NOT NULL,
  surah_id INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  english_translation TEXT NOT NULL,
  juz_number INTEGER NOT NULL,
  FOREIGN KEY (surah_id) REFERENCES surahs(id) ON DELETE CASCADE,
  UNIQUE (surah_id, ayah_number)
);

CREATE TABLE IF NOT EXISTS wallpapers (
  id TEXT PRIMARY KEY NOT NULL,
  image_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  wallpaper_name TEXT NOT NULL,
  wallpaper_category TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_imported INTEGER NOT NULL DEFAULT 0,
  is_downloaded INTEGER NOT NULL DEFAULT 0,
  filename TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ayah_id INTEGER NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (ayah_id) REFERENCES ayahs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recent_verses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ayah_id INTEGER NOT NULL,
  displayed_at TEXT NOT NULL,
  FOREIGN KEY (ayah_id) REFERENCES ayahs(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ayahs_surah_id ON ayahs(surah_id);
CREATE INDEX IF NOT EXISTS idx_ayahs_surah_ayah ON ayahs(surah_id, ayah_number);
CREATE INDEX IF NOT EXISTS idx_ayahs_juz ON ayahs(juz_number);
CREATE INDEX IF NOT EXISTS idx_wallpapers_category ON wallpapers(wallpaper_category);
CREATE INDEX IF NOT EXISTS idx_wallpapers_favorite ON wallpapers(is_favorite);
CREATE INDEX IF NOT EXISTS idx_recent_verses_displayed ON recent_verses(displayed_at DESC);
`;

export interface QuranDatasetFile {
  metadata: {
    source: string;
    englishEdition: string;
    totalSurahs: number;
    totalAyahs: number;
  };
  surahs: Surah[];
  ayahs: Array<{
    id: number;
    surahId: number;
    ayahNumber: number;
    englishTranslation: string;
    juzNumber: number;
  }>;
}

export class QuranDatabase {
  public readonly db: DatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    fs.mkdirSync(DOWNLOADED_WALLPAPERS_DIR, { recursive: true });
    fs.mkdirSync(IMPORTED_WALLPAPERS_DIR, { recursive: true });
    fs.mkdirSync(RENDERED_WALLPAPERS_DIR, { recursive: true });

    this.db = new DatabaseSync(dbPath);
    this.db.exec(SCHEMA_SQL);
    this.dropLegacyArabicColumnIfPresent();
  }

  private dropLegacyArabicColumnIfPresent(): void {
    const cols = this.db.prepare('PRAGMA table_info(ayahs)').all() as Array<{ name: string }>;
    if (cols.some((c) => c.name === 'arabic_text')) {
      this.db.exec('PRAGMA foreign_keys = OFF; DROP TABLE IF EXISTS ayahs; PRAGMA foreign_keys = ON;');
      this.db.exec(SCHEMA_SQL);
    }
  }

  public initializeAndValidate(): DatabaseValidationReport {
    const preCheck = this.validate();
    if (!preCheck.isValid) {
      const raw = fs.readFileSync(QURAN_DATASET_PATH, 'utf8');
      const dataset = JSON.parse(raw) as QuranDatasetFile;

      this.db.exec('BEGIN');
      try {
        this.db.exec('DELETE FROM ayahs; DELETE FROM surahs;');

        const insertSurah = this.db.prepare(
          `INSERT INTO surahs (id, name_arabic, name_english, english_translation, total_ayahs, revelation_type)
           VALUES (?, ?, ?, ?, ?, ?)`
        );
        for (const s of dataset.surahs) {
          insertSurah.run(
            s.id,
            s.nameArabic,
            s.nameEnglish,
            s.englishTranslation,
            s.totalAyahs,
            s.revelationType
          );
        }

        const insertAyah = this.db.prepare(
          `INSERT INTO ayahs (id, surah_id, ayah_number, english_translation, juz_number)
           VALUES (?, ?, ?, ?, ?)`
        );
        for (const a of dataset.ayahs) {
          insertAyah.run(
            a.id,
            a.surahId,
            a.ayahNumber,
            a.englishTranslation,
            a.juzNumber
          );
        }

        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    }

    this.seedBundledWallpapers();

    const report = this.validate();
    if (!report.isValid) {
      throw new Error(`Quran database integrity failed: ${report.errors.join(' ')}`);
    }
    return report;
  }

  public rebuildAndValidate(): DatabaseValidationReport {
    this.db.exec('DELETE FROM ayahs; DELETE FROM surahs;');
    return this.initializeAndValidate();
  }

  private seedBundledWallpapers(): void {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(
      `INSERT OR IGNORE INTO wallpapers (
        id, image_path, public_url, wallpaper_name, wallpaper_category,
        is_favorite, is_imported, is_downloaded, filename, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?, ?)`
    );

    this.db.exec('BEGIN');
    try {
      for (const wp of BUNDLED_WALLPAPERS) {
        const imgPath = path.join(BUNDLED_WALLPAPERS_DIR, wp.filename);
        const publicUrl = `/assets/wallpapers/${wp.filename}`;
        stmt.run(wp.id, imgPath, publicUrl, wp.name, wp.category, wp.filename, now);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public validate(): DatabaseValidationReport {
    const errors: string[] = [];
    const countQuery = (sql: string): number => {
      const row = this.db.prepare(sql).get() as { cnt: number } | undefined;
      return row?.cnt ?? 0;
    };

    const surahCount = countQuery('SELECT COUNT(*) AS cnt FROM surahs');
    const ayahCount = countQuery('SELECT COUNT(*) AS cnt FROM ayahs');
    const duplicateAyahIds = countQuery(
      'SELECT COUNT(*) AS cnt FROM (SELECT id FROM ayahs GROUP BY id HAVING COUNT(*) > 1)'
    );
    const duplicateSurahAyahPairs = countQuery(
      'SELECT COUNT(*) AS cnt FROM (SELECT surah_id, ayah_number FROM ayahs GROUP BY surah_id, ayah_number HAVING COUNT(*) > 1)'
    );
    const missingEnglishCount = countQuery(
      "SELECT COUNT(*) AS cnt FROM ayahs WHERE english_translation IS NULL OR TRIM(english_translation) = ''"
    );
    const invalidReferenceCount = countQuery(
      `SELECT COUNT(*) AS cnt FROM ayahs a
       LEFT JOIN surahs s ON a.surah_id = s.id
       WHERE s.id IS NULL OR a.ayah_number < 1 OR a.ayah_number > s.total_ayahs`
    );
    const surahTotalMismatches = countQuery(
      `SELECT COUNT(*) AS cnt FROM surahs s
       WHERE s.total_ayahs != (SELECT COUNT(*) FROM ayahs a WHERE a.surah_id = s.id)`
    );

    if (surahCount !== EXPECTED_SURAH_COUNT) {
      errors.push(`Expected ${EXPECTED_SURAH_COUNT} surahs, found ${surahCount}.`);
    }
    if (ayahCount !== EXPECTED_AYAH_COUNT) {
      errors.push(`Expected ${EXPECTED_AYAH_COUNT} ayahs, found ${ayahCount}.`);
    }
    if (duplicateAyahIds > 0) errors.push(`Duplicate ayah IDs: ${duplicateAyahIds}`);
    if (duplicateSurahAyahPairs > 0) errors.push(`Duplicate surah:ayah pairs: ${duplicateSurahAyahPairs}`);
    if (missingEnglishCount > 0) errors.push(`Missing English translation: ${missingEnglishCount}`);
    if (invalidReferenceCount > 0) errors.push(`Invalid references: ${invalidReferenceCount}`);
    if (surahTotalMismatches > 0) errors.push(`Surah total mismatches: ${surahTotalMismatches}`);

    return {
      isValid: errors.length === 0,
      surahCount,
      ayahCount,
      expectedSurahCount: EXPECTED_SURAH_COUNT,
      expectedAyahCount: EXPECTED_AYAH_COUNT,
      duplicateAyahIds,
      duplicateSurahAyahPairs,
      missingEnglishCount,
      invalidReferenceCount,
      surahTotalMismatches,
      validatedAt: new Date().toISOString(),
      errors,
    };
  }

  public getAllSurahs(): Surah[] {
    const rows = this.db.prepare('SELECT * FROM surahs ORDER BY id ASC').all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: Number(r.id),
      nameArabic: String(r.name_arabic),
      nameEnglish: String(r.name_english),
      englishTranslation: String(r.english_translation),
      totalAyahs: Number(r.total_ayahs),
      revelationType: String(r.revelation_type),
    }));
  }

  public getSurahById(surahId: number): Surah | null {
    const r = this.db.prepare('SELECT * FROM surahs WHERE id = ?').get(surahId) as
      | Record<string, unknown>
      | undefined;
    if (!r) return null;
    return {
      id: Number(r.id),
      nameArabic: String(r.name_arabic),
      nameEnglish: String(r.name_english),
      englishTranslation: String(r.english_translation),
      totalAyahs: Number(r.total_ayahs),
      revelationType: String(r.revelation_type),
    };
  }

  public getAyahsBySurah(surahId: number): Ayah[] {
    const rows = this.db
      .prepare(
        `SELECT a.*, s.name_english
         FROM ayahs a JOIN surahs s ON a.surah_id = s.id
         WHERE a.surah_id = ? ORDER BY a.ayah_number ASC`
      )
      .all(surahId) as Array<Record<string, unknown>>;
    return rows.map(mapAyahRow);
  }

  public getAyahByReference(surahId: number, ayahNumber: number): Ayah | null {
    const r = this.db
      .prepare(
        `SELECT a.*, s.name_english
         FROM ayahs a JOIN surahs s ON a.surah_id = s.id
         WHERE a.surah_id = ? AND a.ayah_number = ?`
      )
      .get(surahId, ayahNumber) as Record<string, unknown> | undefined;
    return r ? mapAyahRow(r) : null;
  }

  public getAyahById(ayahId: number): Ayah | null {
    const r = this.db
      .prepare(
        `SELECT a.*, s.name_english
         FROM ayahs a JOIN surahs s ON a.surah_id = s.id
         WHERE a.id = ?`
      )
      .get(ayahId) as Record<string, unknown> | undefined;
    return r ? mapAyahRow(r) : null;
  }

  public searchAyahs(query: string, limit = 50): Ayah[] {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const like = `%${trimmed}%`;
    const rows = this.db
      .prepare(
        `SELECT a.*, s.name_english
         FROM ayahs a JOIN surahs s ON a.surah_id = s.id
         WHERE a.english_translation LIKE ? OR s.name_english LIKE ?
         ORDER BY a.id ASC LIMIT ?`
      )
      .all(like, like, limit) as Array<Record<string, unknown>>;
    return rows.map(mapAyahRow);
  }

  public getFavoriteAyahs(): Ayah[] {
    const rows = this.db
      .prepare(
        `SELECT a.*, s.name_english
         FROM favorites f
         JOIN ayahs a ON f.ayah_id = a.id
         JOIN surahs s ON a.surah_id = s.id
         ORDER BY f.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map(mapAyahRow);
  }

  public getFavoriteAyahIds(): number[] {
    const rows = this.db.prepare('SELECT ayah_id FROM favorites').all() as Array<{ ayah_id: number }>;
    return rows.map((r) => Number(r.ayah_id));
  }

  public addFavoriteAyah(ayahId: number): void {
    this.db
      .prepare('INSERT OR IGNORE INTO favorites (ayah_id, created_at) VALUES (?, ?)')
      .run(ayahId, new Date().toISOString());
  }

  public removeFavoriteAyah(ayahId: number): void {
    this.db.prepare('DELETE FROM favorites WHERE ayah_id = ?').run(ayahId);
  }

  public recordRecentVerse(ayahId: number): void {
    this.db
      .prepare('INSERT INTO recent_verses (ayah_id, displayed_at) VALUES (?, ?)')
      .run(ayahId, new Date().toISOString());
    this.db.exec(
      `DELETE FROM recent_verses WHERE id NOT IN (
        SELECT id FROM recent_verses ORDER BY displayed_at DESC LIMIT 500
      )`
    );
  }

  public getRecentAyahIds(limit = 50): number[] {
    const rows = this.db
      .prepare('SELECT ayah_id FROM recent_verses ORDER BY displayed_at DESC LIMIT ?')
      .all(limit) as Array<{ ayah_id: number }>;
    return rows.map((r) => Number(r.ayah_id));
  }

  public getAllWallpapers(): WallpaperItem[] {
    const rows = this.db
      .prepare('SELECT * FROM wallpapers ORDER BY is_imported DESC, created_at ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map(mapWallpaperRow);
  }

  public getWallpaperById(id: string): WallpaperItem | null {
    const r = this.db.prepare('SELECT * FROM wallpapers WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return r ? mapWallpaperRow(r) : null;
  }

  public upsertWallpaper(item: WallpaperItem): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO wallpapers (
          id, image_path, public_url, wallpaper_name, wallpaper_category,
          is_favorite, is_imported, is_downloaded, filename, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        item.id,
        item.imagePath,
        item.publicUrl,
        item.wallpaperName,
        item.wallpaperCategory,
        item.isFavorite ? 1 : 0,
        item.isImported ? 1 : 0,
        item.isDownloaded ? 1 : 0,
        item.filename,
        item.createdAt
      );
  }

  public setWallpaperFavorite(id: string, isFavorite: boolean): void {
    this.db.prepare('UPDATE wallpapers SET is_favorite = ? WHERE id = ?').run(isFavorite ? 1 : 0, id);
  }

  public setWallpaperDownloaded(id: string, downloaded: boolean): void {
    this.db.prepare('UPDATE wallpapers SET is_downloaded = ? WHERE id = ?').run(downloaded ? 1 : 0, id);
  }

  public deleteWallpaper(id: string): void {
    this.db.prepare('DELETE FROM wallpapers WHERE id = ?').run(id);
  }

  public getSetting(key: string): string | null {
    const row = this.db
      .prepare('SELECT setting_value FROM settings WHERE setting_key = ?')
      .get(key) as { setting_value: string } | undefined;
    return row?.setting_value ?? null;
  }

  public setSetting(key: string, value: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)')
      .run(key, value);
  }

  public loadSettings(): AppSettings {
    const raw = this.getSetting('app_settings');
    if (!raw) return DEFAULT_APP_SETTINGS;
    try {
      return { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_APP_SETTINGS;
    }
  }

  public saveSettings(settings: AppSettings): void {
    this.setSetting('app_settings', JSON.stringify(settings));
  }

  public loadStyleConfig(): WallpaperStyleConfig {
    const raw = this.getSetting('wallpaper_style');
    if (!raw) return DEFAULT_WALLPAPER_STYLE;
    try {
      return { ...DEFAULT_WALLPAPER_STYLE, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_WALLPAPER_STYLE;
    }
  }

  public saveStyleConfig(style: WallpaperStyleConfig): void {
    this.setSetting('wallpaper_style', JSON.stringify(style));
  }

  public close(): void {
    this.db.close();
  }
}

function mapAyahRow(r: Record<string, unknown>): Ayah {
  return {
    id: Number(r.id),
    surahId: Number(r.surah_id),
    ayahNumber: Number(r.ayah_number),
    englishTranslation: String(r.english_translation),
    juzNumber: Number(r.juz_number),
    surahNameEnglish: r.name_english ? String(r.name_english) : undefined,
  };
}

function mapWallpaperRow(r: Record<string, unknown>): WallpaperItem {
  return {
    id: String(r.id),
    imagePath: String(r.image_path),
    publicUrl: String(r.public_url),
    wallpaperName: String(r.wallpaper_name),
    wallpaperCategory: String(r.wallpaper_category) as WallpaperItem['wallpaperCategory'],
    isFavorite: Number(r.is_favorite) === 1,
    isImported: Number(r.is_imported) === 1,
    isDownloaded: Number(r.is_downloaded) === 1,
    filename: String(r.filename),
    createdAt: String(r.created_at),
  };
}
