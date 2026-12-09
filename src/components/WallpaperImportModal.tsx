import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  PanResponder,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, SPACING } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { CropRegion, saveCroppedImportedWallpaper } from '../services/wallpaperStorage';
import { WallpaperItem } from '../types';

interface WallpaperImportModalProps {
  visible: boolean;
  pickedImage: {
    uri: string;
    width: number;
    height: number;
    fileName: string;
  } | null;
  onClose: () => void;
  onSaved: (item: WallpaperItem) => Promise<void>;
}

const FRAME_W = 240;
const FRAME_H = 426;

export const WallpaperImportModal: React.FC<WallpaperImportModalProps> = ({
  visible,
  pickedImage,
  onClose,
  onSaved,
}) => {
  const colors = useTheme();
  const [name, setName] = useState('My Custom Wallpaper');
  const [favorite, setFavorite] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [saving, setSaving] = useState(false);

  const baseDimensions = useMemo(() => {
    if (!pickedImage) return { dispW: FRAME_W, dispH: FRAME_H };
    const imgRatio = pickedImage.width / Math.max(1, pickedImage.height);
    const frameRatio = FRAME_W / FRAME_H;
    if (imgRatio > frameRatio) {
      return { dispH: FRAME_H, dispW: FRAME_H * imgRatio };
    }
    return { dispW: FRAME_W, dispH: FRAME_W / imgRatio };
  }, [pickedImage]);

  const clampOffsets = (nx: number, ny: number, z = zoom) => {
    const mx = Math.max(0, (baseDimensions.dispW * z - FRAME_W) / 2);
    const my = Math.max(0, (baseDimensions.dispH * z - FRAME_H) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, nx)),
      y: Math.max(-my, Math.min(my, ny)),
    };
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, gesture) => {
          const clamped = clampOffsets(offsetX + gesture.dx * 0.45, offsetY + gesture.dy * 0.45);
          setOffsetX(clamped.x);
          setOffsetY(clamped.y);
        },
      }),
    [offsetX, offsetY, zoom, baseDimensions]
  );

  const adjustZoom = (delta: number) => {
    const nextZoom = Math.max(1, Math.min(3, Number((zoom + delta).toFixed(2))));
    const clamped = clampOffsets(offsetX, offsetY, nextZoom);
    setZoom(nextZoom);
    setOffsetX(clamped.x);
    setOffsetY(clamped.y);
  };

  const handleSave = async () => {
    if (!pickedImage) return;
    setSaving(true);
    try {
      const scaledW = baseDimensions.dispW * zoom;
      const scaledH = baseDimensions.dispH * zoom;
      const visibleLeft = (scaledW - FRAME_W) / 2 - offsetX;
      const visibleTop = (scaledH - FRAME_H) / 2 - offsetY;

      const scaleToSourceX = pickedImage.width / scaledW;
      const scaleToSourceY = pickedImage.height / scaledH;

      const cropRegion: CropRegion = {
        originX: Math.max(0, visibleLeft * scaleToSourceX),
        originY: Math.max(0, visibleTop * scaleToSourceY),
        width: Math.min(pickedImage.width, FRAME_W * scaleToSourceX),
        height: Math.min(pickedImage.height, FRAME_H * scaleToSourceY),
      };

      const item = await saveCroppedImportedWallpaper({
        sourceUri: pickedImage.uri,
        cropRegion,
        name,
        favorite,
      });
      await onSaved(item);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      onClose();
    } catch (err) {
      Alert.alert(
        'Import Failed',
        err instanceof Error ? err.message : 'Unable to save imported wallpaper.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.overlayScrim }]}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Crop & Position Wallpaper</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Drag image to adjust framing • Zoom {zoom.toFixed(1)}x
          </Text>

          <View
            style={[styles.cropFrame, { borderColor: colors.gold }]}
            {...panResponder.panHandlers}
          >
            {pickedImage && (
              <Image
                source={{ uri: pickedImage.uri }}
                style={{
                  width: baseDimensions.dispW * zoom,
                  height: baseDimensions.dispH * zoom,
                  transform: [{ translateX: offsetX }, { translateY: offsetY }],
                }}
                resizeMode="cover"
              />
            )}
          </View>

          <View style={styles.zoomControls}>
            <TouchableOpacity
              onPress={() => adjustZoom(-0.25)}
              style={[styles.zoomBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Ionicons name="remove" size={18} color={colors.textPrimary} />
              <Text style={[styles.zoomBtnText, { color: colors.textPrimary }]}>Zoom Out</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setZoom(1);
                setOffsetX(0);
                setOffsetY(0);
              }}
              style={[styles.zoomBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Text style={[styles.zoomBtnText, { color: colors.textSecondary }]}>Center</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => adjustZoom(0.25)}
              style={[styles.zoomBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Ionicons name="add" size={18} color={colors.textPrimary} />
              <Text style={[styles.zoomBtnText, { color: colors.textPrimary }]}>Zoom In</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Wallpaper name"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          />

          <View style={styles.favRow}>
            <Text style={[styles.favLabel, { color: colors.textPrimary }]}>Add to Favorites</Text>
            <Switch
              value={favorite}
              onValueChange={setFavorite}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.cream}
            />
          </View>

          <TouchableOpacity
            disabled={saving}
            onPress={handleSave}
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          >
            {saving ? (
              <ActivityIndicator color={colors.textOnPrimary} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.textOnPrimary} />
                <Text style={[styles.saveBtnText, { color: colors.textOnPrimary }]}>
                  Save & Set as Wallpaper
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 10,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 18,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  hint: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  cropFrame: {
    width: FRAME_W,
    height: FRAME_H,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050C09',
  },
  zoomControls: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  zoomBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  zoomBtnText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  input: {
    width: '100%',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  favRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  favLabel: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  saveBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: RADII.pill,
  },
  saveBtnText: {
    fontSize: 14.5,
    fontFamily: 'Inter_600SemiBold',
  },
});
