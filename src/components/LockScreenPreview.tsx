import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getEnglishFontFamily } from '../constants/fonts';
import { resolveWallpaperImageSource } from '../services/wallpaperStorage';
import { Ayah, WallpaperItem, WallpaperStyleConfig } from '../types';

interface LockScreenPreviewProps {
  wallpaper: WallpaperItem | null;
  ayah: Ayah | null;
  styleConfig: WallpaperStyleConfig;
  compact?: boolean;
  showClockChrome?: boolean;
}

export const LockScreenPreview: React.FC<LockScreenPreviewProps> = ({
  wallpaper,
  ayah,
  styleConfig,
  compact = false,
  showClockChrome = true,
}) => {
  const imageSource = resolveWallpaperImageSource(wallpaper);
  const scaleFactor = compact ? 0.62 : 0.82;

  const englishFontFamily = getEnglishFontFamily(styleConfig.englishFont);
  const englishSize = Math.round(styleConfig.englishFontSize * scaleFactor);
  const refSize = Math.max(10, Math.round(englishSize * 0.84));

  const justifyContent =
    styleConfig.textPosition === 'top'
      ? 'flex-start'
      : styleConfig.textPosition === 'bottom'
      ? 'flex-end'
      : 'center';

  const translateY = (styleConfig.verticalOffsetPercent / 100) * (compact ? 210 : 380);

  const textShadowStyle = styleConfig.shadowEnabled
    ? {
        textShadowColor: 'rgba(0,0,0,0.72)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 6,
      }
    : undefined;

  const boxBg =
    styleConfig.textBackgroundOpacity > 0.01
      ? `rgba(7, 17, 13, ${styleConfig.textBackgroundOpacity.toFixed(2)})`
      : 'transparent';

  const boxBorder =
    styleConfig.textBackgroundOpacity > 0.01
      ? `rgba(215, 176, 92, ${(styleConfig.textBackgroundOpacity * 0.45).toFixed(2)})`
      : 'transparent';

  const surahName = ayah?.surahNameEnglish ?? (ayah ? `Surah ${ayah.surahId}` : 'Ash-Sharh');
  const referenceLine = ayah
    ? `Surah ${surahName} ${ayah.surahId}:${ayah.ayahNumber}`
    : 'Surah Ash-Sharh 94:6';

  return (
    <View style={[styles.frame, compact && styles.frameCompact]}>
      {imageSource ? (
        <Image source={imageSource} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <LinearGradient
          colors={['#08241A', '#114231', '#05150F']}
          style={StyleSheet.absoluteFill}
        />
      )}

      <View style={styles.scrim} />

      {showClockChrome && (
        <View style={[styles.clockArea, compact && styles.clockAreaCompact]}>
          <View style={styles.statusRow}>
            <Ionicons name="lock-closed" size={compact ? 11 : 13} color="rgba(255,255,255,0.86)" />
            <Text style={[styles.statusText, compact && { fontSize: 10 }]}>Quranic Moments</Text>
          </View>
          <Text style={[styles.clockTime, compact && styles.clockTimeCompact]}>05:14</Text>
          <Text style={[styles.clockDate, compact && styles.clockDateCompact]}>
            Al-Jumu'ah • Peaceful Dawn
          </Text>
        </View>
      )}

      <View
        style={[
          styles.verseZone,
          {
            justifyContent,
            paddingTop: showClockChrome ? (compact ? 72 : 118) : 20,
            paddingBottom: compact ? 18 : 34,
          },
        ]}
      >
        <View
          style={[
            styles.verseCard,
            {
              backgroundColor: boxBg,
              borderColor: boxBorder,
              borderWidth: styleConfig.textBackgroundOpacity > 0.01 ? 1 : 0,
              transform: [{ translateY }],
              paddingHorizontal: compact ? 14 : 20,
              paddingVertical: compact ? 12 : 18,
            },
          ]}
        >
          <Text
            style={[
              textShadowStyle,
              {
                fontFamily: englishFontFamily,
                fontSize: englishSize,
                lineHeight: Math.round(englishSize * styleConfig.lineSpacing),
                color: styleConfig.textColor,
                textAlign: styleConfig.textAlignment,
              },
            ]}
          >
            {ayah?.englishTranslation ?? 'Indeed, with hardship [will be] ease.'}
          </Text>

          {styleConfig.showReference && (
            <Text
              style={[
                styles.refText,
                textShadowStyle,
                {
                  fontFamily: englishFontFamily,
                  fontSize: refSize,
                  textAlign: styleConfig.textAlignment,
                  marginTop: compact ? 8 : 12,
                },
              ]}
            >
              {referenceLine}
            </Text>
          )}
        </View>
      </View>

      {showClockChrome && !compact && (
        <View style={styles.bottomHint}>
          <View style={styles.pillIndicator} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    aspectRatio: 9 / 17.5,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#071B14',
    borderWidth: 1.5,
    borderColor: 'rgba(215, 176, 92, 0.35)',
  },
  frameCompact: {
    aspectRatio: 9 / 13.5,
    borderRadius: 22,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(4, 10, 8, 0.18)',
  },
  clockArea: {
    position: 'absolute',
    top: 18,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 2,
  },
  clockAreaCompact: {
    top: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  statusText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.4,
  },
  clockTime: {
    color: '#FFFFFF',
    fontSize: 44,
    fontFamily: 'Inter_400Regular',
    letterSpacing: 1,
    includeFontPadding: false,
  },
  clockTimeCompact: {
    fontSize: 28,
  },
  clockDate: {
    color: 'rgba(246, 241, 230, 0.85)',
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  clockDateCompact: {
    fontSize: 10,
  },
  verseZone: {
    flex: 1,
    paddingHorizontal: 16,
  },
  verseCard: {
    borderRadius: 18,
  },
  refText: {
    color: '#E8C97F',
    letterSpacing: 0.5,
  },
  bottomHint: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pillIndicator: {
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
});
