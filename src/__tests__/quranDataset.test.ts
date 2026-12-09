import quranData from '../assets/quran/quran-data.json';
import { TOPIC_CATEGORIES } from '../constants/topics';
import { validateRawDataset } from '../database/validator';

describe('Complete Quran Dataset Integrity (English-Only Verses)', () => {
  test('contains all 114 surahs and 6,236 ayahs with zero errors', () => {
    const report = validateRawDataset(quranData);
    expect(report.isValid).toBe(true);
    expect(report.surahCount).toBe(114);
    expect(report.ayahCount).toBe(6236);
    expect(report.duplicateAyahIds).toBe(0);
    expect(report.duplicateSurahAyahPairs).toBe(0);
    expect(report.missingEnglishCount).toBe(0);
    expect(report.invalidReferenceCount).toBe(0);
    expect(report.surahTotalMismatches).toBe(0);
    expect(report.errors).toEqual([]);
  });

  test('includes Surah Ash-Sharh 94:6 English translation', () => {
    const ayah = quranData.ayahs.find((a) => a.surahId === 94 && a.ayahNumber === 6);
    expect(ayah).toBeDefined();
    expect(ayah?.englishTranslation).toContain('hardship');
    expect(ayah?.englishTranslation).toContain('ease');
  });

  test('all 12 curated topic categories map to real ayahs', () => {
    const refMap = new Map<string, boolean>();
    for (const a of quranData.ayahs) {
      refMap.set(`${a.surahId}:${a.ayahNumber}`, true);
    }
    expect(TOPIC_CATEGORIES.length).toBe(12);
    for (const topic of TOPIC_CATEGORIES) {
      expect(topic.references.length).toBeGreaterThan(0);
      for (const ref of topic.references) {
        expect(refMap.has(`${ref.surahId}:${ref.ayahNumber}`)).toBe(true);
      }
    }
  });
});
