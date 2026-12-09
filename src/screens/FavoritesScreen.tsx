import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { VerseCard } from '../components/VerseCard';
import { RADII, SPACING } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { resolveWallpaperImageSource } from '../services/wallpaperStorage';
import { useAppStore } from '../store/useAppStore';
import { Ayah, WallpaperItem } from '../types';

export const FavoritesScreen: React.FC = () => {
  const colors = useTheme();

  const favoriteAyahs = useAppStore((s) => s.favoriteAyahs);
  const favoriteAyahIds = useAppStore((s) => s.favoriteAyahIds);
  const currentAyah = useAppStore((s) => s.currentAyah);
  const wallpapers = useAppStore((s) => s.wallpapers);
  const activeWallpaperId = useAppStore((s) => s.activeWallpaperId);
  const styleConfig = useAppStore((s) => s.styleConfig);

  const toggleFavoriteAyah = useAppStore((s) => s.toggleFavoriteAyah);
  const setManualVerse = useAppStore((s) => s.setManualVerse);
  const selectWallpaper = useAppStore((s) => s.selectWallpaper);
  const toggleFavoriteWallpaper = useAppStore((s) => s.toggleFavoriteWallpaper);
  const applyCurrentWallpaper = useAppStore((s) => s.applyCurrentWallpaper);

  const [tab, setTab] = useState<'verses' | 'wallpapers'>('verses');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredVerses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return favoriteAyahs;
    return favoriteAyahs.filter(
      (a) =>
        a.englishTranslation.toLowerCase().includes(q) ||
        (a.surahNameEnglish?.toLowerCase().includes(q) ?? false) ||
        `${a.surahId}:${a.ayahNumber}`.includes(q)
    );
  }, [favoriteAyahs, searchQuery]);

  const favoriteWallpapers = useMemo(
    () => wallpapers.filter((w) => w.isFavorite),
    [wallpapers]
  );

  const handleShareVerse = async (ayah: Ayah) => {
    const ref = `Surah ${ayah.surahNameEnglish ?? ayah.surahId} ${ayah.surahId}:${ayah.ayahNumber}`;
    await Share.share({
      message: `"${ayah.englishTranslation}"\n— ${ref}`,
    });
  };

  const renderWallpaperCard = ({ item }: { item: WallpaperItem }) => {
    const isActive = item.id === activeWallpaperId;
    const src = resolveWallpaperImageSource(item);
    return (
      <View
        style={[
          styles.wpCard,
          {
            backgroundColor: colors.surface,
            borderColor: isActive ? colors.gold : colors.border,
          },
        ]}
      >
        {src && <Image source={src} style={styles.wpThumb} resizeMode="cover" />}
        <View style={styles.wpInfo}>
          <Text style={[styles.wpName, { color: colors.textPrimary }]}>{item.wallpaperName}</Text>
          <Text style={[styles.wpCat, { color: colors.textMuted }]}>{item.wallpaperCategory}</Text>
          <View style={styles.wpButtons}>
            <TouchableOpacity
              onPress={async () => {
                await selectWallpaper(item);
                await applyCurrentWallpaper();
              }}
              style={[
                styles.wpBtn,
                { backgroundColor: isActive ? colors.primaryDeep : colors.primary },
              ]}
            >
              <Text style={styles.wpBtnText}>{isActive ? 'Active' : 'Set Wallpaper'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => toggleFavoriteWallpaper(item)}
              style={[styles.wpRemoveBtn, { borderColor: colors.border }]}
            >
              <Ionicons name="heart-dislike-outline" size={16} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.gold }]}>SAVED COLLECTION</Text>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Favorites</Text>
      </View>

      <View style={styles.segmentWrap}>
        <TouchableOpacity
          onPress={() => setTab('verses')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: tab === 'verses' ? colors.primary : colors.surface,
              borderColor: tab === 'verses' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: tab === 'verses' ? colors.textOnPrimary : colors.textSecondary },
            ]}
          >
            Saved Verses ({favoriteAyahs.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setTab('wallpapers')}
          style={[
            styles.segmentBtn,
            {
              backgroundColor: tab === 'wallpapers' ? colors.primary : colors.surface,
              borderColor: tab === 'wallpapers' ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: tab === 'wallpapers' ? colors.textOnPrimary : colors.textSecondary },
            ]}
          >
            Wallpapers ({favoriteWallpapers.length})
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'verses' ? (
        <>
          <View style={styles.searchWrap}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search saved verses..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.textPrimary }]}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <FlatList
            data={filteredVerses}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="heart-outline" size={44} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                  No Saved Verses Yet
                </Text>
                <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                  Tap Favorite on any verse from the Home screen or Quran Library.
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <VerseCard
                ayah={item}
                englishFont={styleConfig.englishFont}
                isFavorite={favoriteAyahIds.has(item.id)}
                onToggleFavorite={() => toggleFavoriteAyah(item)}
                onShare={() => handleShareVerse(item)}
                onSetAsCurrent={() => setManualVerse(item.surahId, item.ayahNumber)}
                isCurrentLockVerse={currentAyah?.id === item.id}
              />
            )}
          />
        </>
      ) : (
        <FlatList
          data={favoriteWallpapers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="images-outline" size={44} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                No Saved Wallpapers Yet
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Heart any curated or imported wallpaper in the Wallpapers tab.
              </Text>
            </View>
          }
          renderItem={renderWallpaperCard}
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
    fontSize: 26,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  segmentWrap: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  searchWrap: {
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.xs,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 32,
    gap: 12,
  },
  empty: {
    paddingVertical: 64,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  emptySub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  wpCard: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  wpThumb: {
    width: 96,
    height: 132,
  },
  wpInfo: {
    flex: 1,
    padding: SPACING.md,
    justifyContent: 'space-between',
  },
  wpName: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  wpCat: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  wpButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  wpBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  wpBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  wpRemoveBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
