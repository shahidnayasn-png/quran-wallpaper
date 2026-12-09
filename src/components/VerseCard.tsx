import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getEnglishFontFamily } from '../constants/fonts';
import { RADII, SPACING } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { Ayah, EnglishFontId } from '../types';
import { IslamicPatternOverlay } from './IslamicPatternOverlay';

interface VerseCardProps {
  ayah: Ayah;
  englishFont?: EnglishFontId;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onShare?: () => void;
  onSetAsCurrent?: () => void;
  isCurrentLockVerse?: boolean;
  compact?: boolean;
}

export const VerseCard: React.FC<VerseCardProps> = ({
  ayah,
  englishFont = 'lora',
  isFavorite,
  onToggleFavorite,
  onShare,
  onSetAsCurrent,
  isCurrentLockVerse = false,
  compact = false,
}) => {
  const colors = useTheme();
  const englishFamily = getEnglishFontFamily(englishFont);

  const surahTitle = ayah.surahNameEnglish
    ? `Surah ${ayah.surahNameEnglish} ${ayah.surahId}:${ayah.ayahNumber}`
    : `Surah ${ayah.surahId}:${ayah.ayahNumber}`;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: isCurrentLockVerse ? colors.gold : colors.border,
          padding: compact ? SPACING.lg : SPACING.xl,
        },
      ]}
    >
      <IslamicPatternOverlay color={colors.gold} opacity={0.055} tileSize={84} />

      <View style={styles.topMetaRow}>
        <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.badgeText, { color: colors.primary }]}>{surahTitle}</Text>
        </View>
        <View style={[styles.juzBadge, { backgroundColor: colors.goldSoft }]}>
          <Text style={[styles.juzText, { color: colors.gold }]}>Juz {ayah.juzNumber}</Text>
        </View>
      </View>

      <Text
        style={[
          styles.englishText,
          {
            color: colors.textPrimary,
            fontFamily: englishFamily,
            fontSize: compact ? 15 : 16.5,
            lineHeight: compact ? 23 : 26,
          },
        ]}
      >
        {ayah.englishTranslation}
      </Text>

      <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

      <View style={styles.actionsRow}>
        <TouchableOpacity
          onPress={onToggleFavorite}
          style={[
            styles.actionChip,
            {
              backgroundColor: isFavorite ? colors.goldSoft : colors.surfaceElevated,
              borderColor: isFavorite ? colors.gold : colors.borderSubtle,
            },
          ]}
          accessibilityLabel={isFavorite ? 'Remove verse from favorites' : 'Save verse to favorites'}
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={17}
            color={isFavorite ? colors.gold : colors.textSecondary}
          />
          <Text
            style={[
              styles.actionText,
              { color: isFavorite ? colors.gold : colors.textSecondary },
            ]}
          >
            {isFavorite ? 'Saved' : 'Favorite'}
          </Text>
        </TouchableOpacity>

        {onShare && (
          <TouchableOpacity
            onPress={onShare}
            style={[
              styles.actionChip,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.borderSubtle },
            ]}
            accessibilityLabel="Share verse"
          >
            <Ionicons name="share-outline" size={17} color={colors.textSecondary} />
            <Text style={[styles.actionText, { color: colors.textSecondary }]}>Share</Text>
          </TouchableOpacity>
        )}

        {onSetAsCurrent && (
          <TouchableOpacity
            onPress={onSetAsCurrent}
            style={[
              styles.actionChip,
              {
                backgroundColor: isCurrentLockVerse ? colors.primary : colors.primarySoft,
                borderColor: colors.primary,
                marginLeft: 'auto',
              },
            ]}
            accessibilityLabel="Set as lock-screen verse"
          >
            <Ionicons
              name={isCurrentLockVerse ? 'checkmark-circle' : 'phone-portrait-outline'}
              size={16}
              color={isCurrentLockVerse ? colors.textOnPrimary : colors.primary}
            />
            <Text
              style={[
                styles.actionText,
                { color: isCurrentLockVerse ? colors.textOnPrimary : colors.primary },
              ]}
            >
              {isCurrentLockVerse ? 'Active Verse' : 'Set Lock Screen'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  juzBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  juzText: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  englishText: {
    textAlign: 'left',
  },
  divider: {
    height: 1,
    marginVertical: SPACING.md,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  actionText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
});
