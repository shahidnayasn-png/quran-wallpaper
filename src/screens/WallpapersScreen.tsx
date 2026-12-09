import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LockScreenPreview } from '../components/LockScreenPreview';
import { WallpaperImportModal } from '../components/WallpaperImportModal';
import { RADII, SPACING } from '../constants/theme';
import { WALLPAPER_CATEGORIES } from '../constants/wallpapers';
import { useTheme } from '../hooks/useTheme';
import {
  pickLocalWallpaperImage,
  resolveWallpaperImageSource,
} from '../services/wallpaperStorage';
import { useAppStore } from '../store/useAppStore';
import { WallpaperItem } from '../types';

export const WallpapersScreen: React.FC = () => {
  const colors = useTheme();
  const wallpapers = useAppStore((s) => s.wallpapers);
  const activeWallpaperId = useAppStore((s) => s.activeWallpaperId);
  const currentAyah = useAppStore((s) => s.currentAyah);
  const styleConfig = useAppStore((s) => s.styleConfig);

  const selectWallpaper = useAppStore((s) => s.selectWallpaper);
  const downloadWallpaper = useAppStore((s) => s.downloadWallpaper);
  const toggleFavoriteWallpaper = useAppStore((s) => s.toggleFavoriteWallpaper);
  const addImportedWallpaper = useAppStore((s) => s.addImportedWallpaper);
  const removeImportedWallpaper = useAppStore((s) => s.removeImportedWallpaper);
  const applyCurrentWallpaper = useAppStore((s) => s.applyCurrentWallpaper);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [previewItem, setPreviewItem] = useState<WallpaperItem | null>(null);
  const [showVerseOverlayInPreview, setShowVerseOverlayInPreview] = useState(true);
  const [pickedImage, setPickedImage] = useState<{
    uri: string;
    width: number;
    height: number;
    fileName: string;
  } | null>(null);

  const categoryTabs = useMemo(
    () => ['All', 'Imported', ...WALLPAPER_CATEGORIES],
    []
  );

  const filteredWallpapers = useMemo(() => {
    if (selectedCategory === 'All') return wallpapers;
    if (selectedCategory === 'Imported') return wallpapers.filter((w) => w.isImported);
    return wallpapers.filter((w) => w.wallpaperCategory === selectedCategory);
  }, [wallpapers, selectedCategory]);

  const handleImportPress = async () => {
    try {
      const picked = await pickLocalWallpaperImage();
      if (picked) {
        setPickedImage(picked);
      }
    } catch (err) {
      Alert.alert(
        'Unable to Pick Image',
        err instanceof Error ? err.message : 'Please select a valid JPG, PNG, or WebP image.'
      );
    }
  };

  const handleDeleteImported = (item: WallpaperItem) => {
    Alert.alert(
      'Delete Imported Wallpaper',
      `Remove "${item.wallpaperName}" from your library?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removeImportedWallpaper(item);
            if (previewItem?.id === item.id) {
              setPreviewItem(null);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>CURATED GALLERY</Text>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Wallpapers</Text>
        </View>
        <TouchableOpacity
          onPress={handleImportPress}
          style={[styles.importBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.textOnPrimary} />
          <Text style={[styles.importBtnText, { color: colors.textOnPrimary }]}>Import</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryBar}
        style={styles.categoryScroll}
      >
        {categoryTabs.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => setSelectedCategory(cat)}
              style={[
                styles.categoryPill,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.categoryText,
                  { color: active ? colors.textOnPrimary : colors.textSecondary },
                ]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <FlatList
        data={filteredWallpapers}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.gridContent}
        columnWrapperStyle={styles.gridRow}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="images-outline" size={44} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No wallpapers in {selectedCategory}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
              Tap Import to add a photo from your Android gallery.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isActive = item.id === activeWallpaperId;
          const imgSource = resolveWallpaperImageSource(item);
          return (
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => setPreviewItem(item)}
              style={[
                styles.tile,
                {
                  borderColor: isActive ? colors.gold : colors.border,
                  borderWidth: isActive ? 2 : 1,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              {imgSource && <Image source={imgSource} style={styles.tileImage} resizeMode="cover" />}
              <View style={styles.tileOverlay}>
                <View style={styles.tileTopRow}>
                  {isActive ? (
                    <View style={[styles.activeTag, { backgroundColor: colors.primary }]}>
                      <Text style={styles.activeTagText}>Active</Text>
                    </View>
                  ) : (
                    <View />
                  )}
                  <TouchableOpacity
                    onPress={() => toggleFavoriteWallpaper(item)}
                    style={styles.heartBubble}
                  >
                    <Ionicons
                      name={item.isFavorite ? 'heart' : 'heart-outline'}
                      size={16}
                      color={item.isFavorite ? '#E8C97F' : '#FFFFFF'}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.tileBottom}>
                  <Text style={styles.tileName} numberOfLines={1}>
                    {item.wallpaperName}
                  </Text>
                  <Text style={styles.tileCat} numberOfLines={1}>
                    {item.wallpaperCategory}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal
        visible={previewItem !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setPreviewItem(null)}
      >
        <View style={[styles.previewModal, { backgroundColor: colors.overlayScrim }]}>
          {previewItem && (
            <View style={styles.previewContent}>
              <View style={styles.previewTopBar}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.previewTitle}>{previewItem.wallpaperName}</Text>
                  <Text style={styles.previewSub}>{previewItem.wallpaperCategory}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowVerseOverlayInPreview((v) => !v)}
                  style={styles.toggleOverlayChip}
                >
                  <Ionicons
                    name={showVerseOverlayInPreview ? 'eye' : 'eye-off-outline'}
                    size={16}
                    color="#E8C97F"
                  />
                  <Text style={styles.toggleOverlayText}>
                    {showVerseOverlayInPreview ? 'Verse On' : 'Clean'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setPreviewItem(null)} style={styles.closeIcon}>
                  <Ionicons name="close" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.previewFrameWrap}>
                {showVerseOverlayInPreview ? (
                  <LockScreenPreview
                    wallpaper={previewItem}
                    ayah={currentAyah}
                    styleConfig={styleConfig}
                  />
                ) : (
                  <View style={styles.rawImageFrame}>
                    {resolveWallpaperImageSource(previewItem) && (
                      <Image
                        source={resolveWallpaperImageSource(previewItem)!}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                      />
                    )}
                  </View>
                )}
              </View>

              <View style={styles.previewActions}>
                <TouchableOpacity
                  onPress={async () => {
                    await downloadWallpaper(previewItem);
                    const updated = useAppStore
                      .getState()
                      .wallpapers.find((w) => w.id === previewItem.id);
                    if (updated) setPreviewItem(updated);
                  }}
                  style={[styles.iconActionBtn, { backgroundColor: colors.surface }]}
                >
                  <Ionicons
                    name={previewItem.isDownloaded ? 'cloud-done' : 'download-outline'}
                    size={20}
                    color={colors.primary}
                  />
                  <Text style={[styles.iconActionLabel, { color: colors.textPrimary }]}>
                    {previewItem.isDownloaded ? 'Offline' : 'Download'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={async () => {
                    await toggleFavoriteWallpaper(previewItem);
                    const updated = useAppStore
                      .getState()
                      .wallpapers.find((w) => w.id === previewItem.id);
                    if (updated) setPreviewItem(updated);
                  }}
                  style={[styles.iconActionBtn, { backgroundColor: colors.surface }]}
                >
                  <Ionicons
                    name={previewItem.isFavorite ? 'heart' : 'heart-outline'}
                    size={20}
                    color={previewItem.isFavorite ? colors.gold : colors.textPrimary}
                  />
                  <Text style={[styles.iconActionLabel, { color: colors.textPrimary }]}>
                    Favorite
                  </Text>
                </TouchableOpacity>

                {previewItem.isImported && (
                  <TouchableOpacity
                    onPress={() => handleDeleteImported(previewItem)}
                    style={[styles.iconActionBtn, { backgroundColor: colors.surface }]}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                    <Text style={[styles.iconActionLabel, { color: colors.danger }]}>Delete</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={async () => {
                    await selectWallpaper(previewItem);
                    await applyCurrentWallpaper();
                    setPreviewItem(null);
                  }}
                  style={[styles.setWallpaperBtn, { backgroundColor: colors.primary }]}
                >
                  <Ionicons name="checkmark-circle" size={19} color={colors.textOnPrimary} />
                  <Text style={[styles.setWallpaperText, { color: colors.textOnPrimary }]}>
                    Set Wallpaper
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>

      <WallpaperImportModal
        visible={pickedImage !== null}
        pickedImage={pickedImage}
        onClose={() => setPickedImage(null)}
        onSaved={async (item) => {
          await addImportedWallpaper(item, true);
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  importBtnText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  categoryScroll: {
    maxHeight: 46,
    marginBottom: SPACING.sm,
  },
  categoryBar: {
    paddingHorizontal: SPACING.lg,
    gap: 8,
    alignItems: 'center',
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  gridContent: {
    padding: SPACING.lg,
    paddingBottom: 28,
    gap: SPACING.md,
  },
  gridRow: {
    gap: SPACING.md,
  },
  tile: {
    flex: 1,
    aspectRatio: 9 / 14,
    borderRadius: RADII.lg,
    overflow: 'hidden',
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  tileOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'space-between',
    padding: 10,
    backgroundColor: 'rgba(0,0,0,0.16)',
  },
  tileTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  activeTagText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontFamily: 'Inter_700Bold',
  },
  heartBubble: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileBottom: {
    backgroundColor: 'rgba(6, 16, 12, 0.72)',
    borderRadius: RADII.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  tileName: {
    color: '#FBF8F1',
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  tileCat: {
    color: '#D7B05C',
    fontSize: 10.5,
    fontFamily: 'Inter_400Regular',
    marginTop: 1,
  },
  emptyState: {
    paddingVertical: 64,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  previewModal: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  previewContent: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    gap: SPACING.md,
  },
  previewTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
  },
  previewSub: {
    color: '#D7B05C',
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  toggleOverlayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  toggleOverlayText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  closeIcon: {
    padding: 4,
  },
  previewFrameWrap: {
    width: '100%',
    maxWidth: 290,
    alignSelf: 'center',
  },
  rawImageFrame: {
    width: '100%',
    aspectRatio: 9 / 17.5,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(215, 176, 92, 0.35)',
  },
  previewActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    gap: 3,
  },
  iconActionLabel: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  setWallpaperBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: RADII.md,
  },
  setWallpaperText: {
    fontSize: 13.5,
    fontFamily: 'Inter_700Bold',
  },
});
