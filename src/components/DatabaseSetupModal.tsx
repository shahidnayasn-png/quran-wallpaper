import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, SPACING } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { IslamicPatternOverlay } from './IslamicPatternOverlay';

interface DatabaseSetupSplashProps {
  progress: number;
  message: string;
  error: string | null;
  onRetry: () => void;
}

export const DatabaseSetupSplash: React.FC<DatabaseSetupSplashProps> = ({
  progress,
  message,
  error,
  onRetry,
}) => {
  const colors = useTheme();
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));

  return (
    <View style={[styles.container, { backgroundColor: colors.primaryDeep }]}>
      <IslamicPatternOverlay color={colors.gold} opacity={0.1} tileSize={96} />

      <View style={styles.content}>
        <View style={[styles.emblem, { borderColor: colors.gold, backgroundColor: 'rgba(15, 94, 67, 0.35)' }]}>
          <Ionicons name="book-outline" size={38} color={colors.gold} />
        </View>

        <Text style={styles.title}>Quranic Moments</Text>
        <Text style={styles.subtitle}>
          Quran Lock-Screen &amp; Daily Reflection Companion
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={onRetry}
              style={[styles.retryBtn, { backgroundColor: colors.gold }]}
            >
              <Text style={styles.retryLabel}>Retry Setup</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.progressWrap}>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${pct}%`, backgroundColor: colors.gold },
                ]}
              />
            </View>
            <View style={styles.statusRow}>
              <ActivityIndicator size="small" color={colors.gold} />
              <Text style={styles.statusText}>{message}</Text>
              <Text style={styles.pctText}>{pct}%</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xxl,
  },
  content: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  emblem: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  title: {
    color: '#FBF8F1',
    fontSize: 28,
    fontFamily: 'PlayfairDisplay_700Bold',
    textAlign: 'center',
  },
  subtitle: {
    color: '#D8CEB8',
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: SPACING.xxxl,
  },
  progressWrap: {
    width: '100%',
    gap: 10,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    flex: 1,
    color: '#EDE5D5',
    fontSize: 12.5,
    fontFamily: 'Inter_400Regular',
  },
  pctText: {
    color: '#E8C97F',
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  errorBox: {
    width: '100%',
    backgroundColor: 'rgba(182, 61, 61, 0.25)',
    borderRadius: RADII.md,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    color: '#FFD7D7',
    fontSize: 13,
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  retryLabel: {
    color: '#091B14',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
});
