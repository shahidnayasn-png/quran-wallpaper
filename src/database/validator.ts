import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseValidationReport } from '../types';
import { EXPECTED_AYAH_COUNT, EXPECTED_SURAH_COUNT } from './schema';

export interface QuranDatasetShape {
  metadata: {
    source: string;
    englishEdition: string;
    totalSurahs: number;
    totalAyahs: number;
  };
  surahs: Array<{
    id: number;
    nameArabic: string;
    nameEnglish: string;
    englishTranslation: string;
    revelationType: string;
    totalAyahs: number;
  }>;
  ayahs: Array<{
    id: number;
    surahId: number;
    ayahNumber: number;
    englishTranslation: string;
    juzNumber: number;
  }>;
}

export function validateRawDataset(dataset: QuranDatasetShape): DatabaseValidationReport {
  const errors: string[] = [];
  const surahIds = new Set<number>();
  const surahExpectedTotals = new Map<number, number>();
  const surahActualCounts = new Map<number, number>();
  const ayahIds = new Set<number>();
  const surahAyahPairs = new Set<string>();

  let duplicateAyahIds = 0;
  let duplicateSurahAyahPairs = 0;
  let missingEnglishCount = 0;
  let invalidReferenceCount = 0;

  for (const s of dataset.surahs) {
    if (s.id < 1 || s.id > EXPECTED_SURAH_COUNT || surahIds.has(s.id)) {
      invalidReferenceCount++;
    }
    surahIds.add(s.id);
    surahExpectedTotals.set(s.id, s.totalAyahs);
    surahActualCounts.set(s.id, 0);
  }

  for (const a of dataset.ayahs) {
    if (ayahIds.has(a.id)) duplicateAyahIds++;
    ayahIds.add(a.id);

    const pair = `${a.surahId}:${a.ayahNumber}`;
    if (surahAyahPairs.has(pair)) duplicateSurahAyahPairs++;
    surahAyahPairs.add(pair);

    if (!a.englishTranslation || a.englishTranslation.trim().length === 0) missingEnglishCount++;

    const maxAyah = surahExpectedTotals.get(a.surahId);
    if (!maxAyah || a.ayahNumber < 1 || a.ayahNumber > maxAyah) {
      invalidReferenceCount++;
    } else {
      surahActualCounts.set(a.surahId, (surahActualCounts.get(a.surahId) ?? 0) + 1);
    }
  }

  let surahTotalMismatches = 0;
  for (const [surahId, expected] of surahExpectedTotals.entries()) {
    if ((surahActualCounts.get(surahId) ?? 0) !== expected) {
      surahTotalMismatches++;
    }
  }

  if (dataset.surahs.length !== EXPECTED_SURAH_COUNT) {
    errors.push(`Expected ${EXPECTED_SURAH_COUNT} surahs, found ${dataset.surahs.length}.`);
  }
  if (dataset.ayahs.length !== EXPECTED_AYAH_COUNT) {
    errors.push(`Expected ${EXPECTED_AYAH_COUNT} ayahs, found ${dataset.ayahs.length}.`);
  }
  if (duplicateAyahIds > 0) errors.push(`Found ${duplicateAyahIds} duplicate ayah IDs.`);
  if (duplicateSurahAyahPairs > 0) errors.push(`Found ${duplicateSurahAyahPairs} duplicate surah:ayah pairs.`);
  if (missingEnglishCount > 0) errors.push(`Found ${missingEnglishCount} ayahs missing English translation.`);
  if (invalidReferenceCount > 0) errors.push(`Found ${invalidReferenceCount} invalid surah/ayah references.`);
  if (surahTotalMismatches > 0) errors.push(`Found ${surahTotalMismatches} surah total mismatches.`);

  return {
    isValid: errors.length === 0,
    surahCount: dataset.surahs.length,
    ayahCount: dataset.ayahs.length,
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

export async function validateSQLiteDatabase(db: SQLiteDatabase): Promise<DatabaseValidationReport> {
  const errors: string[] = [];

  const surahCountRow = await db.getFirstAsync<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM surahs');
  const ayahCountRow = await db.getFirstAsync<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ayahs');

  const dupIdRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM (SELECT id FROM ayahs GROUP BY id HAVING COUNT(*) > 1)'
  );
  const dupPairRow = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM (SELECT surah_id, ayah_number FROM ayahs GROUP BY surah_id, ayah_number HAVING COUNT(*) > 1)'
  );
  const missingEnRow = await db.getFirstAsync<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM ayahs WHERE english_translation IS NULL OR TRIM(english_translation) = ''"
  );
  const invalidRefRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM ayahs a
     LEFT JOIN surahs s ON a.surah_id = s.id
     WHERE s.id IS NULL OR a.ayah_number < 1 OR a.ayah_number > s.total_ayahs`
  );
  const mismatchRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM surahs s
     WHERE s.total_ayahs != (SELECT COUNT(*) FROM ayahs a WHERE a.surah_id = s.id)`
  );

  const surahCount = surahCountRow?.cnt ?? 0;
  const ayahCount = ayahCountRow?.cnt ?? 0;
  const duplicateAyahIds = dupIdRow?.cnt ?? 0;
  const duplicateSurahAyahPairs = dupPairRow?.cnt ?? 0;
  const missingEnglishCount = missingEnRow?.cnt ?? 0;
  const invalidReferenceCount = invalidRefRow?.cnt ?? 0;
  const surahTotalMismatches = mismatchRow?.cnt ?? 0;

  if (surahCount !== EXPECTED_SURAH_COUNT) {
    errors.push(`Expected ${EXPECTED_SURAH_COUNT} surahs in SQLite, found ${surahCount}.`);
  }
  if (ayahCount !== EXPECTED_AYAH_COUNT) {
    errors.push(`Expected ${EXPECTED_AYAH_COUNT} ayahs in SQLite, found ${ayahCount}.`);
  }
  if (duplicateAyahIds > 0) errors.push(`Duplicate ayah IDs: ${duplicateAyahIds}`);
  if (duplicateSurahAyahPairs > 0) errors.push(`Duplicate surah:ayah pairs: ${duplicateSurahAyahPairs}`);
  if (missingEnglishCount > 0) errors.push(`Missing English translation rows: ${missingEnglishCount}`);
  if (invalidReferenceCount > 0) errors.push(`Invalid surah/ayah references: ${invalidReferenceCount}`);
  if (surahTotalMismatches > 0) errors.push(`Surah ayah count mismatches: ${surahTotalMismatches}`);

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
