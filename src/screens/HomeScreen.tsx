import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { IslamicPatternOverlay } from '../components/IslamicPatternOverlay';
import { LockScreenPreview } from '../components/LockScreenPreview';
import { getEnglishFontFamily } from '../constants/fonts';
import { RADII, SPACING } from '../constants/theme';
import { TOPIC_CATEGORIES } from '../constants/topics';
import { useTheme } from '../hooks/useTheme';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useAppStore } from '../store/useAppStore';
import { VerseSourceFilter } from '../types';

export const HomeScreen: React.FC = () => {
  const colors = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const currentAyah = useAppStore((s) => s.currentAyah);
  const favoriteAyahIds = useAppStore((s) => s.favoriteAyahIds);
  const wallpapers = useAppStore((s) => s.wallpapers);
  const activeWallpaperId = useAppStore((s) => s.activeWallpaperId);
  const styleConfig = useAppStore((s) => s.styleConfig);
  const settings = useAppStore((s) => s.settings);
  const surahs = useAppStore((s) => s.surahs);
  const isApplyingWallpaper = useAppStore((s) => s.isApplyingWallpaper);
  const lastStatusBanner = useAppStore((s) => s.lastStatusBanner);

  const changeVerse = useAppStore((s) => s.changeVerse);
  const toggleFavoriteAyah = useAppStore((s) => s.toggleFavoriteAyah);
  const applyCurrentWallpaper = useAppStore((s) => s.applyCurrentWallpaper);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const clearStatusBanner = useAppStore((s) => s.clearStatusBanner);

  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  const activeWallpaper = useMemo(
    () => wallpapers.find((w) => w.id === activeWallpaperId) ?? wallpapers[0] ?? null,
    [wallpapers, activeWallpaperId]
  );

  const isFavorite = currentAyah ? favoriteAyahIds.has(currentAyah.id) : false;

  const surahDisplay = currentAyah
    ? `Surah ${currentAyah.surahNameEnglish ?? currentAyah.surahId} ${currentAyah.surahId}:${currentAyah.ayahNumber}`
    : 'Surah Ash-Sharh 94:6';

  const filterLabel = useMemo(() => {
    const f = settings.verseFilter;
    if (f.type === 'all') return 'All 6,236 Ayahs';
    if (f.type === 'favorites') return 'Saved Favorites';
    if (f.type === 'topic') {
      return TOPIC_CATEGORIES.find((t) => t.id === f.topicId)?.name ?? 'Topic';
    }
    if (f.type === 'surah') {
      const s = surahs.find((item) => item.id === f.surahId);
      return s ? `Surah ${s.nameEnglish}` : `Surah ${f.surahId}`;
    }
    return 'All Verses';
  }, [settings.verseFilter, surahs]);

  const handleShareVerse = async () => {
    if (!currentAyah) return;
    await Share.share({
      message: `"${currentAyah.englishTranslation}"\n— ${surahDisplay}`,
    });
  };

  const handleSelectFilter = async (nextFilter: VerseSourceFilter) => {
    setFilterModalVisible(false);
    await updateSettings({ verseFilter: nextFilter });
    await changeVerse();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.brandEyebrow, { color: colors.gold }]}>QURANIC MOMENTS</Text>
            <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>Daily Reflection</Text>
          </View>
          <TouchableOpacity
            onPress={() => updateSettings({ lockScreenEnabled: !settings.lockScreenEnabled })}
            style={[
              styles.lockPill,
              {
                backgroundColor: settings.lockScreenEnabled ? colors.primary : colors.surfaceElevated,
                borderColor: settings.lockScreenEnabled ? colors.primary : colors.border,
              },
            ]}
          >
            <Ionicons
              name={settings.lockScreenEnabled ? 'lock-closed' : 'lock-open-outline'}
              size={14}
              color={settings.lockScreenEnabled ? colors.textOnPrimary : colors.textSecondary}
            />
            <Text
              style={[
                styles.lockPillText,
                { color: settings.lockScreenEnabled ? colors.textOnPrimary : colors.textSecondary },
              ]}
            >
              {settings.lockScreenEnabled ? 'Lock Mode On' : 'Lock Mode Off'}
            </Text>
          </TouchableOpacity>
        </View>

        {lastStatusBanner && (
          <TouchableOpacity
            onPress={clearStatusBanner}
            style={[styles.banner, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
            <Text style={[styles.bannerText, { color: colors.primaryDeep }]}>{lastStatusBanner}</Text>
            <Ionicons name="close" size={16} color={colors.primary} />
          </TouchableOpacity>
        )}

        {/* Prominent Current Verse Card */}
        <View
          style={[
            styles.verseCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <IslamicPatternOverlay color={colors.gold} opacity={0.06} tileSize={84} />

          <View style={styles.verseHeaderRow}>
            <TouchableOpacity
              onPress={() => setFilterModalVisible(true)}
              style={[styles.filterChip, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}
            >
              <Ionicons name="compass-outline" size={14} color={colors.gold} />
              <Text style={[styles.filterChipText, { color: colors.gold }]}>{filterLabel}</Text>
              <Ionicons name="chevron-down" size={13} color={colors.gold} />
            </TouchableOpacity>

            {currentAyah && (
              <Text style={[styles.juzLabel, { color: colors.textMuted }]}>
                Juz {currentAyah.juzNumber}
              </Text>
            )}
          </View>

          {currentAyah && (
            <Animated.View key={currentAyah.id} entering={FadeIn.duration(280)} exiting={FadeOut.duration(180)}>
              <Text
                style={[
                  styles.englishVerse,
                  {
                    color: colors.textPrimary,
                    fontFamily: getEnglishFontFamily(styleConfig.englishFont),
                  },
                ]}
              >
                “{currentAyah.englishTranslation}”
              </Text>

              <Text style={[styles.referenceText, { color: colors.primary }]}>{surahDisplay}</Text>
            </Animated.View>
          )}

          <View style={styles.verseActions}>
            <TouchableOpacity
              onPress={() => currentAyah && toggleFavoriteAyah(currentAyah)}
              style={[
                styles.secondaryActionBtn,
                {
                  backgroundColor: isFavorite ? colors.goldSoft : colors.surfaceElevated,
                  borderColor: isFavorite ? colors.gold : colors.border,
                },
              ]}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={18}
                color={isFavorite ? colors.gold : colors.textSecondary}
              />
              <Text
                style={[
                  styles.secondaryActionLabel,
                  { color: isFavorite ? colors.gold : colors.textPrimary },
                ]}
              >
                {isFavorite ? 'Favorited' : 'Favorite'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleShareVerse}
              style={[
                styles.secondaryActionBtn,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <Ionicons name="share-social-outline" size={18} color={colors.textSecondary} />
              <Text style={[styles.secondaryActionLabel, { color: colors.textPrimary }]}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => changeVerse()}
              style={[styles.primaryActionBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="shuffle-outline" size={18} color={colors.textOnPrimary} />
              <Text style={[styles.primaryActionLabel, { color: colors.textOnPrimary }]}>
                Change Verse
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Current Wallpaper & Lock Screen Preview Card */}
        <View
          style={[
            styles.wallpaperCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <View>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Active Lock-Screen Design
              </Text>
              <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
                {activeWallpaper?.wallpaperName ?? 'Curated Wallpaper'} •{' '}
                {settings.verseChangeFrequency === 'screen_wake'
                  ? 'Changes on Screen Wake'
                  : settings.verseChangeFrequency.replace('_', ' ')}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setPreviewModalVisible(true)}
              style={[styles.previewBadge, { backgroundColor: colors.primarySoft }]}
            >
              <Ionicons name="expand-outline" size={15} color={colors.primary} />
              <Text style={[styles.previewBadgeText, { color: colors.primary }]}>Preview</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.compactPreviewRow}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setPreviewModalVisible(true)}
              style={styles.compactPreviewFrame}
            >
              <LockScreenPreview
                wallpaper={activeWallpaper}
                ayah={currentAyah}
                styleConfig={styleConfig}
                compact
              />
            </TouchableOpacity>

            <View style={styles.designButtonsCol}>
              <TouchableOpacity
                onPress={() => navigation.navigate('WallpaperEditor')}
                style={[
                  styles.designBtn,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Ionicons name="color-palette-outline" size={20} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.designBtnTitle, { color: colors.textPrimary }]}>
                    Customize Design
                  </Text>
                  <Text style={[styles.designBtnSub, { color: colors.textMuted }]}>
                    Fonts, position, shadows
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPreviewModalVisible(true)}
                style={[
                  styles.designBtn,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Ionicons name="phone-portrait-outline" size={20} color={colors.gold} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.designBtnTitle, { color: colors.textPrimary }]}>
                    Preview Lock Screen
                  </Text>
                  <Text style={[styles.designBtnSub, { color: colors.textMuted }]}>
                    Full-size Android preview
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={isApplyingWallpaper}
                onPress={() => applyCurrentWallpaper()}
                style={[styles.applyNowBtn, { backgroundColor: colors.primaryDeep }]}
              >
                <Ionicons name="checkmark-done" size={18} color={colors.gold} />
                <Text style={[styles.applyNowText, { color: colors.cream }]}>
                  {isApplyingWallpaper ? 'Applying...' : 'Apply to Lock Screen'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={previewModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setPreviewModalVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlayScrim }]}>
          <View style={styles.modalPreviewContainer}>
            <LockScreenPreview
              wallpaper={activeWallpaper}
              ayah={currentAyah}
              styleConfig={styleConfig}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                onPress={() => setPreviewModalVisible(false)}
                style={[styles.modalBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={[styles.modalBtnText, { color: colors.textPrimary }]}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  await applyCurrentWallpaper();
                  setPreviewModalVisible(false);
                }}
                style={[styles.modalBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.modalBtnText, { color: colors.textOnPrimary }]}>
                  Apply Now
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={[styles.sheetOverlay, { backgroundColor: colors.overlayScrim }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                Choose Verse Source
              </Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                onPress={() => handleSelectFilter({ type: 'all' })}
                style={[
                  styles.topicRow,
                  {
                    borderColor: settings.verseFilter.type === 'all' ? colors.primary : colors.borderSubtle,
                    backgroundColor:
                      settings.verseFilter.type === 'all' ? colors.primarySoft : colors.surfaceElevated,
                  },
                ]}
              >
                <Ionicons name="book-outline" size={20} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.topicName, { color: colors.textPrimary }]}>
                    Complete Quran (All 6,236 Ayahs)
                  </Text>
                  <Text style={[styles.topicDesc, { color: colors.textMuted }]}>
                    Non-repeating selection across all 114 Surahs
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleSelectFilter({ type: 'favorites' })}
                style={[
                  styles.topicRow,
                  {
                    borderColor:
                      settings.verseFilter.type === 'favorites' ? colors.gold : colors.borderSubtle,
                    backgroundColor:
                      settings.verseFilter.type === 'favorites'
                        ? colors.goldSoft
                        : colors.surfaceElevated,
                  },
                ]}
              >
                <Ionicons name="heart-outline" size={20} color={colors.gold} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.topicName, { color: colors.textPrimary }]}>
                    My Favorite Verses
                  </Text>
                  <Text style={[styles.topicDesc, { color: colors.textMuted }]}>
                    Rotate among verses you have saved
                  </Text>
                </View>
              </TouchableOpacity>

              <Text style={[styles.topicGroupTitle, { color: colors.textMuted }]}>
                CURATED THEMATIC REFLECTIONS
              </Text>
              {TOPIC_CATEGORIES.map((topic) => {
                const selected =
                  settings.verseFilter.type === 'topic' &&
                  settings.verseFilter.topicId === topic.id;
                return (
                  <TouchableOpacity
                    key={topic.id}
                    onPress={() => handleSelectFilter({ type: 'topic', topicId: topic.id })}
                    style={[
                      styles.topicRow,
                      {
                        borderColor: selected ? colors.primary : colors.borderSubtle,
                        backgroundColor: selected ? colors.primarySoft : colors.surfaceElevated,
                      },
                    ]}
                  >
                    <Ionicons
                      name={topic.icon as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={selected ? colors.primary : colors.gold}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.topicName, { color: colors.textPrimary }]}>
                        {topic.name}
                      </Text>
                      <Text style={[styles.topicDesc, { color: colors.textMuted }]}>
                        {topic.description}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: 32,
    gap: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandEyebrow: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.5,
  },
  brandTitle: {
    fontSize: 26,
    fontFamily: 'PlayfairDisplay_700Bold',
    marginTop: 2,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  lockPillText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'Inter_500Medium',
  },
  verseCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    overflow: 'hidden',
  },
  verseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  juzLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  englishVerse: {
    fontSize: 20,
    lineHeight: 31,
    textAlign: 'center',
    marginBottom: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  referenceText: {
    fontSize: 13.5,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  verseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.xl,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  secondaryActionLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: RADII.pill,
  },
  primaryActionLabel: {
    fontSize: 13.5,
    fontFamily: 'Inter_600SemiBold',
  },
  wallpaperCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
  },
  sectionSubtitle: {
    fontSize: 12.5,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  previewBadgeText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  compactPreviewRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    alignItems: 'stretch',
  },
  compactPreviewFrame: {
    width: 142,
  },
  designButtonsCol: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 8,
  },
  designBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  designBtnTitle: {
    fontSize: 13.5,
    fontFamily: 'Inter_600SemiBold',
  },
  designBtnSub: {
    fontSize: 11.5,
    fontFamily: 'Inter_400Regular',
    marginTop: 1,
  },
  applyNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: RADII.md,
  },
  applyNowText: {
    fontSize: 13.5,
    fontFamily: 'Inter_600SemiBold',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalPreviewContainer: {
    width: '100%',
    maxWidth: 320,
    gap: SPACING.md,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  modalBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: SPACING.xl,
    paddingBottom: 28,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    fontSize: 19,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  topicGroupTitle: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.1,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 8,
  },
  topicName: {
    fontSize: 14.5,
    fontFamily: 'Inter_600SemiBold',
  },
  topicDesc: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
});
