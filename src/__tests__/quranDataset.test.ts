import { TOPIC_CATEGORIES } from '../constants/topics.ts';
import { WALLPAPER_CATEGORIES, BUNDLED_WALLPAPERS } from '../constants/wallpapers.ts';
import { EXPECTED_AYAH_COUNT, EXPECTED_SURAH_COUNT, QuranDatabase } from '../database/sqliteDb.ts';

describe('Node.js SQLite Quran Database & Dataset Integrity', () => {
  let db: QuranDatabase;

  beforeAll(() => {
    db = new QuranDatabase(':memory:');
  });

  afterAll(() => {
    db.close();
  });

  test('installs and validates all 114 surahs and 6,236 English ayahs offline', () => {
    const report = db.initializeAndValidate();
    expect(report.isValid).toBe(true);
    expect(report.surahCount).toBe(EXPECTED_SURAH_COUNT);
    expect(report.ayahCount).toBe(EXPECTED_AYAH_COUNT);
    expect(report.duplicateAyahIds).toBe(0);
    expect(report.duplicateSurahAyahPairs).toBe(0);
    expect(report.missingEnglishCount).toBe(0);
    expect(report.invalidReferenceCount).toBe(0);
    expect(report.surahTotalMismatches).toBe(0);
  });

  test('retrieves Surah Ash-Sharh 94:6 in English without Arabic verse text', () => {
    const ayah = db.getAyahByReference(94, 6);
    expect(ayah).not.toBeNull();
    expect('arabicText' in (ayah as object)).toBe(false);
    expect(ayah?.englishTranslation).toContain('hardship');
    expect(ayah?.englishTranslation).toContain('ease');

    const searchResults = db.searchAyahs('hardship');
    expect(searchResults.length).toBeGreaterThan(0);
    expect(searchResults.some((a) => a.surahId === 94 && a.ayahNumber === 6)).toBe(true);
  });

  test('verifies all 12 topic categories and 24 curated wallpapers across 12 categories', () => {
    expect(TOPIC_CATEGORIES.length).toBe(12);
    for (const topic of TOPIC_CATEGORIES) {
      expect(topic.references.length).toBeGreaterThan(0);
      for (const ref of topic.references) {
        const ayah = db.getAyahByReference(ref.surahId, ref.ayahNumber);
        expect(ayah).not.toBeNull();
      }
    }

    expect(WALLPAPER_CATEGORIES.length).toBe(12);
    expect(BUNDLED_WALLPAPERS.length).toBe(24);
    const wps = db.getAllWallpapers();
    expect(wps.length).toBe(24);
  });
});
