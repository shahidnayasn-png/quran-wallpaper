export const DATABASE_NAME = 'quranic_moments.db';

export const EXPECTED_SURAH_COUNT = 114;
export const EXPECTED_AYAH_COUNT = 6236;

export const SCHEMA_SQL = `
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
  wallpaper_name TEXT NOT NULL,
  wallpaper_category TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_imported INTEGER NOT NULL DEFAULT 0,
  is_downloaded INTEGER NOT NULL DEFAULT 0,
  bundled_key TEXT,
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
CREATE INDEX IF NOT EXISTS idx_recent_verses_ayah ON recent_verses(ayah_id);
`;
