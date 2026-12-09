import type { TopicCategory } from '../types/index.ts';

/**
 * Curated thematic verse groupings for Quranic Moments.
 * Note: These are editorial thematic groupings created to aid reflection;
 * every verse retains its exact Surah:Ayah reference from the Quran dataset.
 */
export const CURATED_TOPIC_ATTRIBUTION =
  'Curated thematic groupings for daily reflection. Always read verses within their full Surah context.';

export const TOPIC_CATEGORIES: TopicCategory[] = [
  {
    id: 'patience',
    name: 'Patience (Sabr)',
    description: 'Steadfastness, perseverance, and quiet endurance',
    icon: 'hourglass-outline',
    references: [
      { surahId: 2, ayahNumber: 153 },
      { surahId: 2, ayahNumber: 155 },
      { surahId: 3, ayahNumber: 200 },
      { surahId: 16, ayahNumber: 127 },
      { surahId: 39, ayahNumber: 10 },
      { surahId: 103, ayahNumber: 3 },
    ],
  },
  {
    id: 'gratitude',
    name: 'Gratitude (Shukr)',
    description: 'Thankfulness for blessings seen and unseen',
    icon: 'sunny-outline',
    references: [
      { surahId: 2, ayahNumber: 152 },
      { surahId: 14, ayahNumber: 7 },
      { surahId: 16, ayahNumber: 18 },
      { surahId: 27, ayahNumber: 40 },
      { surahId: 31, ayahNumber: 12 },
      { surahId: 55, ayahNumber: 13 },
    ],
  },
  {
    id: 'forgiveness',
    name: 'Forgiveness (Maghfirah)',
    description: 'Returning to Allah and seeking His pardon',
    icon: 'water-outline',
    references: [
      { surahId: 3, ayahNumber: 135 },
      { surahId: 4, ayahNumber: 110 },
      { surahId: 39, ayahNumber: 53 },
      { surahId: 42, ayahNumber: 25 },
      { surahId: 71, ayahNumber: 10 },
    ],
  },
  {
    id: 'hope',
    name: 'Hope (Raja)',
    description: 'Never despairing of Allah’s grace and nearness',
    icon: 'sparkles-outline',
    references: [
      { surahId: 2, ayahNumber: 186 },
      { surahId: 12, ayahNumber: 87 },
      { surahId: 39, ayahNumber: 53 },
      { surahId: 93, ayahNumber: 5 },
      { surahId: 94, ayahNumber: 5 },
    ],
  },
  {
    id: 'mercy',
    name: 'Mercy (Rahmah)',
    description: 'Allah’s all-encompassing compassion and kindness',
    icon: 'heart-outline',
    references: [
      { surahId: 6, ayahNumber: 54 },
      { surahId: 7, ayahNumber: 156 },
      { surahId: 21, ayahNumber: 107 },
      { surahId: 25, ayahNumber: 63 },
      { surahId: 40, ayahNumber: 7 },
    ],
  },
  {
    id: 'faith',
    name: 'Faith (Iman)',
    description: 'Certainty, light, and conviction of the heart',
    icon: 'star-outline',
    references: [
      { surahId: 2, ayahNumber: 255 },
      { surahId: 2, ayahNumber: 285 },
      { surahId: 24, ayahNumber: 35 },
      { surahId: 49, ayahNumber: 15 },
      { surahId: 57, ayahNumber: 4 },
    ],
  },
  {
    id: 'prayer',
    name: 'Prayer (Salah & Dua)',
    description: 'Intimate conversation, remembrance, and supplication',
    icon: 'moon-outline',
    references: [
      { surahId: 1, ayahNumber: 5 },
      { surahId: 2, ayahNumber: 186 },
      { surahId: 14, ayahNumber: 40 },
      { surahId: 20, ayahNumber: 14 },
      { surahId: 40, ayahNumber: 60 },
    ],
  },
  {
    id: 'peace',
    name: 'Peace (Sakinah)',
    description: 'Tranquility through the remembrance of Allah',
    icon: 'leaf-outline',
    references: [
      { surahId: 13, ayahNumber: 28 },
      { surahId: 48, ayahNumber: 4 },
      { surahId: 59, ayahNumber: 23 },
      { surahId: 89, ayahNumber: 27 },
      { surahId: 97, ayahNumber: 5 },
    ],
  },
  {
    id: 'guidance',
    name: 'Guidance (Hidayah)',
    description: 'Light upon the straight path',
    icon: 'compass-outline',
    references: [
      { surahId: 1, ayahNumber: 6 },
      { surahId: 2, ayahNumber: 2 },
      { surahId: 6, ayahNumber: 161 },
      { surahId: 17, ayahNumber: 9 },
      { surahId: 29, ayahNumber: 69 },
    ],
  },
  {
    id: 'trust',
    name: 'Trust in Allah (Tawakkul)',
    description: 'Reliance upon the Best Disposer of affairs',
    icon: 'shield-checkmark-outline',
    references: [
      { surahId: 3, ayahNumber: 159 },
      { surahId: 3, ayahNumber: 173 },
      { surahId: 8, ayahNumber: 2 },
      { surahId: 9, ayahNumber: 51 },
      { surahId: 65, ayahNumber: 3 },
    ],
  },
  {
    id: 'hardship',
    name: 'Hardship & Ease',
    description: 'Comfort in trials and promise of relief',
    icon: 'cloud-outline',
    references: [
      { surahId: 2, ayahNumber: 286 },
      { surahId: 94, ayahNumber: 5 },
      { surahId: 94, ayahNumber: 6 },
      { surahId: 65, ayahNumber: 7 },
      { surahId: 21, ayahNumber: 87 },
    ],
  },
  {
    id: 'strength',
    name: 'Strength & Resolve',
    description: 'Courage, dignity, and divine support',
    icon: 'flame-outline',
    references: [
      { surahId: 2, ayahNumber: 250 },
      { surahId: 3, ayahNumber: 139 },
      { surahId: 8, ayahNumber: 46 },
      { surahId: 41, ayahNumber: 30 },
      { surahId: 47, ayahNumber: 7 },
    ],
  },
];
