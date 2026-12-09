import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ENGLISH_FONT_OPTIONS } from '../constants/fonts';
import { RADII, SPACING } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import {
  getNativeCapabilities,
  openAndroidBatterySettings,
  openAndroidNotificationSettings,
  openAndroidWallpaperSettings,
} from '../services/nativeWallpaperBridge';
import { sendTestReminderNotification } from '../services/notificationService';
import { getWallpaperStorageStats } from '../services/wallpaperStorage';
import { useAppStore } from '../store/useAppStore';
import {
  ThemeMode,
  VerseChangeFrequency,
  WallpaperChangeFrequency,
  WallpaperDestination,
} from '../types';

export const SettingsScreen: React.FC = () => {
  const colors = useTheme();

  const settings = useAppStore((s) => s.settings);
  const styleConfig = useAppStore((s) => s.styleConfig);
  const validationReport = useAppStore((s) => s.validationReport);
  const wallpapers = useAppStore((s) => s.wallpapers);

  const updateSettings = useAppStore((s) => s.updateSettings);
  const updateStyleConfig = useAppStore((s) => s.updateStyleConfig);
  const revalidateDatabase = useAppStore((s) => s.revalidateDatabase);
  const clearBundledWallpaperDownload = useAppStore((s) => s.clearBundledWallpaperDownload);

  const [capabilities, setCapabilities] = useState(() => getNativeCapabilities());
  const [storageStats, setStorageStats] = useState({ fileCount: 0, totalBytes: 0 });
  const [validating, setValidating] = useState(false);

  const refreshDiagnostics = async () => {
    setCapabilities(getNativeCapabilities());
    const stats = await getWallpaperStorageStats();
    setStorageStats(stats);
  };

  useEffect(() => {
    refreshDiagnostics();
  }, [wallpapers.length]);

  const handleValidateDb = async () => {
    setValidating(true);
    try {
      const report = await revalidateDatabase();
      Alert.alert(
        report.isValid ? 'Quran Database Verified' : 'Validation Issues Found',
        `Surahs: ${report.surahCount}/${report.expectedSurahCount}\nAyahs: ${report.ayahCount}/${report.expectedAyahCount}\nDuplicates: ${report.duplicateAyahIds + report.duplicateSurahAyahPairs}\nMissing texts: ${report.missingEnglishCount}`
      );
    } finally {
      setValidating(false);
    }
  };

  const handleClearBundledCache = async () => {
    const cachedBundled = wallpapers.filter((w) => !w.isImported && w.isDownloaded);
    for (const item of cachedBundled) {
      await clearBundledWallpaperDownload(item);
    }
    await refreshDiagnostics();
    Alert.alert('Cache Cleared', 'Downloaded bundled wallpaper copies were cleared.');
  };

  const formatTime = (h: number, m: number) =>
    `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  const renderChoiceGroup = <T extends string>(
    options: Array<{ value: T; label: string }>,
    current: T,
    onSelect: (val: T) => void
  ) => (
    <View style={styles.choiceWrap}>
      {options.map((opt) => {
        const active = opt.value === current;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            style={[
              styles.choicePill,
              {
                backgroundColor: active ? colors.primary : colors.surfaceElevated,
                borderColor: active ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.choiceText,
                { color: active ? colors.textOnPrimary : colors.textPrimary },
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>PREFERENCES &amp; SYSTEM</Text>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Settings</Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Quran Lock Screen Mode
          </Text>

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Enable Quran Lock Screen
              </Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                Automatically updates your lock-screen wallpaper using Android WallpaperManager
              </Text>
            </View>
            <Switch
              value={settings.lockScreenEnabled}
              onValueChange={(v) => updateSettings({ lockScreenEnabled: v })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.cream}
            />
          </View>

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
            Verse Changing Frequency
          </Text>
          {renderChoiceGroup<VerseChangeFrequency>(
            [
              { value: 'screen_wake', label: 'Every Screen Wake' },
              { value: 'every_30_min', label: 'Every 30 Min' },
              { value: 'every_hour', label: 'Every Hour' },
              { value: 'daily', label: 'Once Per Day' },
              { value: 'manual', label: 'Manual Only' },
            ],
            settings.verseChangeFrequency,
            (val) => updateSettings({ verseChangeFrequency: val })
          )}

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
            Background Wallpaper Frequency
          </Text>
          {renderChoiceGroup<WallpaperChangeFrequency>(
            [
              { value: 'fixed', label: 'Keep Fixed' },
              { value: 'daily', label: 'Change Daily' },
              { value: 'screen_wake', label: 'Every Wake' },
            ],
            settings.wallpaperChangeFrequency,
            (val) => updateSettings({ wallpaperChangeFrequency: val })
          )}

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
            Wallpaper Target Screen
          </Text>
          {renderChoiceGroup<WallpaperDestination>(
            [
              { value: 'lock', label: 'Lock Screen' },
              { value: 'home', label: 'Home Screen' },
              { value: 'both', label: 'Both Screens' },
            ],
            settings.wallpaperDestination,
            (val) => updateSettings({ wallpaperDestination: val })
          )}

          {capabilities.limitationNote && (
            <View style={[styles.infoBox, { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}>
              <Ionicons name="information-circle-outline" size={18} color={colors.gold} />
              <Text style={[styles.infoBoxText, { color: colors.textPrimary }]}>
                {capabilities.limitationNote}
              </Text>
            </View>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Typography &amp; Theme
          </Text>

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>App Theme</Text>
          {renderChoiceGroup<ThemeMode>(
            [
              { value: 'light', label: 'Cream Light' },
              { value: 'dark', label: 'Obsidian Dark' },
              { value: 'system', label: 'System' },
            ],
            settings.themeMode,
            (val) => updateSettings({ themeMode: val })
          )}

          <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Verse Font</Text>
          {renderChoiceGroup(
            ENGLISH_FONT_OPTIONS.map((f) => ({ value: f.id, label: f.label })),
            styleConfig.englishFont,
            (val) => updateStyleConfig({ englishFont: val })
          )}

          <View style={styles.stepperRow}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
              Verse Text Size ({styleConfig.englishFontSize}pt)
            </Text>
            <View style={styles.stepBtns}>
              <TouchableOpacity
                onPress={() =>
                  updateStyleConfig({ englishFontSize: Math.max(11, styleConfig.englishFontSize - 1) })
                }
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Ionicons name="remove" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  updateStyleConfig({ englishFontSize: Math.min(28, styleConfig.englishFontSize + 1) })
                }
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Ionicons name="add" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.rowSub, { color: colors.textMuted }]}>
            Default Translation: Sahih International (Bundled Offline)
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Daily Quran Reminders
          </Text>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Daily Notification
              </Text>
              <Text style={[styles.rowSub, { color: colors.textMuted }]}>
                One gentle daily reflection at {formatTime(settings.reminderHour, settings.reminderMinute)}
              </Text>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(v) => updateSettings({ notificationsEnabled: v })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.cream}
            />
          </View>

          <View style={styles.stepperRow}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
              Reminder Time: {formatTime(settings.reminderHour, settings.reminderMinute)}
            </Text>
            <View style={styles.stepBtns}>
              <TouchableOpacity
                onPress={() =>
                  updateSettings({ reminderHour: (settings.reminderHour + 23) % 24 })
                }
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Ionicons name="remove" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  updateSettings({ reminderHour: (settings.reminderHour + 1) % 24 })
                }
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Ionicons name="add" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            onPress={async () => {
              const ok = await sendTestReminderNotification(settings.verseFilter);
              if (!ok) {
                Alert.alert('Permission Needed', 'Please allow notifications in Android Settings.');
              }
            }}
            style={[styles.outlineBtn, { borderColor: colors.primary }]}
          >
            <Ionicons name="notifications-outline" size={17} color={colors.primary} />
            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
              Send Test Reminder
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Offline Database &amp; Wallpapers
          </Text>

          <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
            Status: {validationReport?.isValid ? 'Verified Offline' : 'Needs Verification'}
          </Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]}>
            Surahs: {validationReport?.surahCount ?? 0}/114 • Ayahs: {validationReport?.ayahCount ?? 0}/6,236 • Duplicates: {(validationReport?.duplicateAyahIds ?? 0) + (validationReport?.duplicateSurahAyahPairs ?? 0)}
          </Text>

          <TouchableOpacity
            disabled={validating}
            onPress={handleValidateDb}
            style={[styles.outlineBtn, { borderColor: colors.primary }]}
          >
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.primary} />
            <Text style={[styles.outlineBtnText, { color: colors.primary }]}>
              {validating ? 'Validating...' : 'Re-Verify Complete Quran Database'}
            </Text>
          </TouchableOpacity>

          <Text style={[styles.rowSub, { color: colors.textMuted, marginTop: 6 }]}>
            Offline Wallpaper Files: {storageStats.fileCount} files (
            {(storageStats.totalBytes / (1024 * 1024)).toFixed(2)} MB)
          </Text>

          <TouchableOpacity
            onPress={handleClearBundledCache}
            style={[styles.outlineBtn, { borderColor: colors.border }]}
          >
            <Ionicons name="trash-outline" size={17} color={colors.textSecondary} />
            <Text style={[styles.outlineBtnText, { color: colors.textSecondary }]}>
              Clear Cached Gallery Downloads
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            Android Permissions &amp; Setup Guide
          </Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]}>
            Device: {capabilities.manufacturer} (SDK {capabilities.androidSdkInt || 'N/A'}) •
            Native Module: {capabilities.nativeModuleAvailable ? 'Active' : 'Not Loaded'}
          </Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]}>
            1. Keep Lock-Screen Mode enabled to register the lightweight screen-wake receiver.{'\n'}
            2. Disable battery restrictions for Quranic Moments so Android does not stop updates when the screen turns off.{'\n'}
            3. Imported photos use Android Photo Picker with zero broad storage permissions.
          </Text>

          <View style={styles.guideBtnRow}>
            <TouchableOpacity
              onPress={() => openAndroidBatterySettings()}
              style={[styles.guideBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Text style={[styles.guideBtnText, { color: colors.textPrimary }]}>Battery Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => openAndroidNotificationSettings()}
              style={[styles.guideBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Text style={[styles.guideBtnText, { color: colors.textPrimary }]}>Notifications</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => openAndroidWallpaperSettings()}
              style={[styles.guideBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Text style={[styles.guideBtnText, { color: colors.textPrimary }]}>System Wallpaper</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
            About &amp; Quran Data Attribution
          </Text>
          <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
            Quranic Moments v1.0.0 — Offline Quran Lock-Screen Companion.
          </Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]}>
            • English Translation: Sahih International (en.sahih) via Tanzil.net / AlQuran.cloud.{'\n'}
            • Typography: Playfair Display, Lora, Inter (SIL Open Font License).
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    padding: SPACING.lg,
    paddingBottom: 36,
    gap: SPACING.md,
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
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16.5,
    fontFamily: 'Inter_700Bold',
  },
  subLabel: {
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 4,
  },
  rowTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  rowSub: {
    fontSize: 12.5,
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  choiceWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  choiceText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  infoBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginTop: 4,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    lineHeight: 17,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  stepBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    marginTop: 4,
  },
  outlineBtnText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  guideBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  guideBtn: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  guideBtnText: {
    fontSize: 11.5,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
  },
});
