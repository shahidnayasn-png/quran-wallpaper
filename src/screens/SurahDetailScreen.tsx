import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { IslamicPatternOverlay } from '../components/IslamicPatternOverlay';
import { VerseCard } from '../components/VerseCard';
import { RADII, SPACING } from '../constants/theme';
import { getAyahsBySurah, getSurahById } from '../database/quranDb';
import { useTheme } from '../hooks/useTheme';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useAppStore } from '../store/useAppStore';
import { Ayah, Surah } from '../types';

export const SurahDetailScreen: React.FC = () => {
  const colors = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'SurahDetail'>>();
  const { surahId } = route.params;

  const currentAyah = useAppStore((s) => s.currentAyah);
  const favoriteAyahIds = useAppStore((s) => s.favoriteAyahIds);
  const styleConfig = useAppStore((s) => s.styleConfig);
  const toggleFavoriteAyah = useAppStore((s) => s.toggleFavoriteAyah);
  const setManualVerse = useAppStore((s) => s.setManualVerse);
  const updateSettings = useAppStore((s) => s.updateSettings);

  const [surah, setSurah] = useState<Surah | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [s, list] = await Promise.all([getSurahById(surahId), getAyahsBySurah(surahId)]);
      if (!cancelled) {
        setSurah(s);
        setAyahs(list);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [surahId]);

  const handleShareAyah = async (ayah: Ayah) => {
    const ref = `Surah ${surah?.nameEnglish ?? ayah.surahId} ${ayah.surahId}:${ayah.ayahNumber}`;
    await Share.share({
      message: `"${ayah.englishTranslation}"\n— ${ref}`,
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.topBar, { borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.topTitle, { color: colors.textPrimary }]}>
            {surah ? `${surah.id}. ${surah.nameEnglish}` : `Surah ${surahId}`}
          </Text>
          {surah && (
            <Text style={[styles.topSub, { color: colors.textMuted }]}>
              {surah.englishTranslation} • {surah.revelationType} • {surah.totalAyahs} Ayahs
            </Text>
          )}
        </View>
        {surah && (
          <TouchableOpacity
            onPress={() => updateSettings({ verseFilter: { type: 'surah', surahId: surah.id } })}
            style={[styles.useSurahBtn, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}
          >
            <Text style={[styles.useSurahText, { color: colors.primary }]}>Lock Filter</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={ayahs}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            surah ? (
              <View style={[styles.banner, { backgroundColor: colors.primaryDeep, borderColor: colors.gold }]}>
                <IslamicPatternOverlay color={colors.gold} opacity={0.1} tileSize={74} />
                <Text style={styles.bannerTitle}>{surah.nameEnglish}</Text>
                <Text style={styles.bannerSub}>
                  {surah.englishTranslation} • {surah.totalAyahs} Ayahs
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <VerseCard
              ayah={item}
              englishFont={styleConfig.englishFont}
              isFavorite={favoriteAyahIds.has(item.id)}
              onToggleFavorite={() => toggleFavoriteAyah(item)}
              onShare={() => handleShareAyah(item)}
              onSetAsCurrent={() => setManualVerse(item.surahId, item.ayahNumber)}
              isCurrentLockVerse={currentAyah?.id === item.id}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  topTitle: {
    fontSize: 17.5,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  topSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  useSurahBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  useSurahText: {
    fontSize: 11.5,
    fontFamily: 'Inter_600SemiBold',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 32,
    gap: SPACING.md,
  },
  banner: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: SPACING.xs,
  },
  bannerTitle: {
    color: '#E8C97F',
    fontSize: 24,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  bannerSub: {
    color: '#FBF8F1',
    fontSize: 13.5,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
  },
});
