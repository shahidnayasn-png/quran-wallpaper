import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { VerseCard } from '../components/VerseCard';
import { RADII, SPACING } from '../constants/theme';
import { searchAyahs } from '../database/quranDb';
import { useTheme } from '../hooks/useTheme';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useAppStore } from '../store/useAppStore';
import { Ayah, Surah } from '../types';

export const QuranLibraryScreen: React.FC = () => {
  const colors = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const surahs = useAppStore((s) => s.surahs);
  const currentAyah = useAppStore((s) => s.currentAyah);
  const favoriteAyahIds = useAppStore((s) => s.favoriteAyahIds);
  const styleConfig = useAppStore((s) => s.styleConfig);
  const toggleFavoriteAyah = useAppStore((s) => s.toggleFavoriteAyah);
  const setManualVerse = useAppStore((s) => s.setManualVerse);

  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'surahs' | 'ayahs'>('surahs');
  const [ayahResults, setAyahResults] = useState<Ayah[]>([]);

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.nameEnglish.toLowerCase().includes(q) ||
        s.englishTranslation.toLowerCase().includes(q) ||
        String(s.id) === q
    );
  }, [surahs, query]);

  useEffect(() => {
    if (searchMode !== 'ayahs') return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setAyahResults([]);
      return;
    }
    let cancelled = false;
    searchAyahs(trimmed, 40).then((rows) => {
      if (!cancelled) setAyahResults(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [query, searchMode]);

  const handleShareAyah = async (ayah: Ayah) => {
    const ref = `Surah ${ayah.surahNameEnglish ?? ayah.surahId} ${ayah.surahId}:${ayah.ayahNumber}`;
    await Share.share({
      message: `"${ayah.englishTranslation}"\n— ${ref}`,
    });
  };

  const renderSurahItem = ({ item }: { item: Surah }) => (
    <TouchableOpacity
      onPress={() => navigation.navigate('SurahDetail', { surahId: item.id })}
      style={[styles.surahRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={[styles.numberMedallion, { backgroundColor: colors.primarySoft, borderColor: colors.gold }]}>
        <Text style={[styles.numberText, { color: colors.primary }]}>{item.id}</Text>
      </View>

      <View style={styles.surahMeta}>
        <Text style={[styles.surahEnglish, { color: colors.textPrimary }]}>{item.nameEnglish}</Text>
        <Text style={[styles.surahSub, { color: colors.textMuted }]}>
          {item.englishTranslation} • {item.revelationType} • {item.totalAyahs} Ayahs
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.gold }]}>COMPLETE OFFLINE QURAN</Text>
        <Text style={[styles.title, { color: colors.textPrimary }]}>114 Surahs • 6,236 Ayahs</Text>
      </View>

      <View style={styles.searchSection}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={
              searchMode === 'surahs'
                ? 'Search Surah name or number...'
                : 'Search verses in English...'
            }
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.modeTabs}>
          <TouchableOpacity
            onPress={() => setSearchMode('surahs')}
            style={[
              styles.modeTab,
              {
                backgroundColor: searchMode === 'surahs' ? colors.primary : colors.surface,
                borderColor: searchMode === 'surahs' ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.modeTabText,
                { color: searchMode === 'surahs' ? colors.textOnPrimary : colors.textSecondary },
              ]}
            >
              Browse Surahs (114)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSearchMode('ayahs')}
            style={[
              styles.modeTab,
              {
                backgroundColor: searchMode === 'ayahs' ? colors.primary : colors.surface,
                borderColor: searchMode === 'ayahs' ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.modeTabText,
                { color: searchMode === 'ayahs' ? colors.textOnPrimary : colors.textSecondary },
              ]}
            >
              Search Ayahs
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {searchMode === 'surahs' ? (
        <FlatList
          data={filteredSurahs}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderSurahItem}
          contentContainerStyle={styles.listContent}
        />
      ) : (
        <FlatList
          data={ayahResults}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="search" size={38} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {query.trim().length < 2
                  ? 'Type at least 2 characters to search across all 6,236 Ayahs.'
                  : 'No matching Ayahs found.'}
              </Text>
            </View>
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
              compact
            />
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.4,
  },
  title: {
    fontSize: 25,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  searchSection: {
    paddingHorizontal: SPACING.lg,
    gap: 10,
    marginBottom: SPACING.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeTabText: {
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 28,
    gap: 10,
  },
  surahRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: SPACING.md,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  numberMedallion: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontSize: 13.5,
    fontFamily: 'Inter_700Bold',
  },
  surahMeta: {
    flex: 1,
  },
  surahEnglish: {
    fontSize: 15.5,
    fontFamily: 'Inter_600SemiBold',
  },
  surahSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  emptyBox: {
    paddingVertical: 54,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 13.5,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});
