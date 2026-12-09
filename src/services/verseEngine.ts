import { TOPIC_CATEGORIES } from '../constants/topics.ts';
import type { QuranDatabase } from '../database/sqliteDb.ts';
import type { Ayah, VerseSourceFilter } from '../types/index.ts';

export function selectNonRepeatingAyahId(
  candidateIds: number[],
  recentIds: number[],
  currentAyahId?: number | null,
  randomFn: () => number = Math.random
): number | null {
  if (candidateIds.length === 0) return null;
  if (candidateIds.length === 1) return candidateIds[0];

  const recentSet = new Set(recentIds);
  if (currentAyahId != null) {
    recentSet.add(currentAyahId);
  }

  let pool = candidateIds.filter((id) => !recentSet.has(id));
  if (pool.length === 0 && currentAyahId != null) {
    pool = candidateIds.filter((id) => id !== currentAyahId);
  }
  if (pool.length === 0) {
    pool = candidateIds;
  }

  const idx = Math.floor(randomFn() * pool.length);
  return pool[Math.min(idx, pool.length - 1)];
}

export function selectNextVerse(
  db: QuranDatabase,
  filter: VerseSourceFilter,
  currentAyahId?: number | null,
  recentAvoidCount = 50,
  recordHistory = true
): Ayah | null {
  const recentIds = db.getRecentAyahIds(recentAvoidCount);
  let candidateIds: number[] = [];

  if (filter.type === 'surah') {
    candidateIds = db.getAyahsBySurah(filter.surahId).map((a) => a.id);
  } else if (filter.type === 'topic') {
    const topic = TOPIC_CATEGORIES.find((t) => t.id === filter.topicId);
    if (topic) {
      for (const ref of topic.references) {
        const a = db.getAyahByReference(ref.surahId, ref.ayahNumber);
        if (a) candidateIds.push(a.id);
      }
    }
  } else if (filter.type === 'favorites') {
    candidateIds = db.getFavoriteAyahIds();
  }

  if (candidateIds.length === 0) {
    candidateIds = Array.from({ length: 6236 }, (_, idx) => idx + 1);
  }

  const chosenId = selectNonRepeatingAyahId(candidateIds, recentIds, currentAyahId);
  if (chosenId == null) return null;

  const ayah = db.getAyahById(chosenId);
  if (ayah && recordHistory) {
    db.recordRecentVerse(ayah.id);
    db.setSetting('current_ayah_id', String(ayah.id));
  }
  return ayah;
}

export function selectManualVerse(
  db: QuranDatabase,
  surahId: number,
  ayahNumber: number
): Ayah | null {
  const ayah = db.getAyahByReference(surahId, ayahNumber);
  if (ayah) {
    db.recordRecentVerse(ayah.id);
    db.setSetting('current_ayah_id', String(ayah.id));
  }
  return ayah;
}
