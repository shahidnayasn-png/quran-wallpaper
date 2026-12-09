import { TOPIC_CATEGORIES } from '../constants/topics';
import {
  getAllSurahs,
  getAyahById,
  getAyahByReference,
  getAyahsBySurah,
  getFavoriteAyahs,
  getRecentAyahIds,
  recordRecentVerse,
} from '../database/quranDb';
import { Ayah, VerseSourceFilter } from '../types';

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

  const index = Math.floor(randomFn() * pool.length);
  return pool[Math.min(index, pool.length - 1)];
}

export async function getCandidateAyahsForFilter(filter: VerseSourceFilter): Promise<Ayah[]> {
  switch (filter.type) {
    case 'surah':
      return getAyahsBySurah(filter.surahId);

    case 'topic': {
      const topic = TOPIC_CATEGORIES.find((t) => t.id === filter.topicId);
      if (!topic) return [];
      const results = await Promise.all(
        topic.references.map((ref) => getAyahByReference(ref.surahId, ref.ayahNumber))
      );
      return results.filter((a): a is Ayah => a !== null);
    }

    case 'favorites':
      return getFavoriteAyahs();

    case 'all':
    default: {
      const surahs = await getAllSurahs();
      return surahs.length > 0 ? [] : [];
    }
  }
}

export async function selectNextVerse(
  filter: VerseSourceFilter,
  currentAyahId?: number | null,
  recentAvoidCount = 50,
  recordHistory = true
): Promise<Ayah | null> {
  const recentIds = await getRecentAyahIds(recentAvoidCount);

  if (filter.type === 'all') {
    const allIds = Array.from({ length: 6236 }, (_, idx) => idx + 1);
    const chosenId = selectNonRepeatingAyahId(allIds, recentIds, currentAyahId);
    if (chosenId == null) return null;
    const ayah = await getAyahById(chosenId);
    if (ayah && recordHistory) {
      await recordRecentVerse(ayah.id);
    }
    return ayah;
  }

  const candidates = await getCandidateAyahsForFilter(filter);
  if (candidates.length === 0) {
    const allIds = Array.from({ length: 6236 }, (_, idx) => idx + 1);
    const chosenId = selectNonRepeatingAyahId(allIds, recentIds, currentAyahId);
    if (chosenId == null) return null;
    const fallback = await getAyahById(chosenId);
    if (fallback && recordHistory) {
      await recordRecentVerse(fallback.id);
    }
    return fallback;
  }

  const candidateIds = candidates.map((a) => a.id);
  const chosenId = selectNonRepeatingAyahId(candidateIds, recentIds, currentAyahId);
  const chosen = candidates.find((a) => a.id === chosenId) ?? candidates[0];
  if (chosen && recordHistory) {
    await recordRecentVerse(chosen.id);
  }
  return chosen;
}

export async function selectManualVerse(surahId: number, ayahNumber: number): Promise<Ayah | null> {
  const ayah = await getAyahByReference(surahId, ayahNumber);
  if (ayah) {
    await recordRecentVerse(ayah.id);
  }
  return ayah;
}
