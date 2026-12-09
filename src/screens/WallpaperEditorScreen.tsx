import React, { useMemo } from 'react';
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
import { useNavigation } from '@react-navigation/native';
import { LockScreenPreview } from '../components/LockScreenPreview';
import {
  ENGLISH_FONT_OPTIONS,
  TEXT_COLOR_SWATCHES,
  WALLPAPER_PRESETS,
} from '../constants/fonts';
import { RADII, SPACING } from '../constants/theme';
import { useTheme } from '../hooks/useTheme';
import { useAppStore } from '../store/useAppStore';
import { TextAlignment, VerticalPosition } from '../types';

export const WallpaperEditorScreen: React.FC = () => {
  const colors = useTheme();
  const navigation = useNavigation();

  const wallpapers = useAppStore((s) => s.wallpapers);
  const activeWallpaperId = useAppStore((s) => s.activeWallpaperId);
  const currentAyah = useAppStore((s) => s.currentAyah);
  const styleConfig = useAppStore((s) => s.styleConfig);
  const isApplyingWallpaper = useAppStore((s) => s.isApplyingWallpaper);

  const updateStyleConfig = useAppStore((s) => s.updateStyleConfig);
  const resetStyleConfig = useAppStore((s) => s.resetStyleConfig);
  const applyCurrentWallpaper = useAppStore((s) => s.applyCurrentWallpaper);

  const activeWallpaper = useMemo(
    () => wallpapers.find((w) => w.id === activeWallpaperId) ?? wallpapers[0] ?? null,
    [wallpapers, activeWallpaperId]
  );

  const handleSaveAndApply = async () => {
    const result = await applyCurrentWallpaper();
    Alert.alert(
      result.applied ? 'Wallpaper Updated' : 'Design Saved',
      result.applied
        ? 'Your customized Quran wallpaper has been applied.'
        : result.reason ?? 'Your customized wallpaper layout has been saved offline.'
    );
  };

  const renderStepper = (
    label: string,
    valueLabel: string,
    onDec: () => void,
    onInc: () => void
  ) => (
    <View style={styles.stepperRow}>
      <Text style={[styles.controlLabel, { color: colors.textPrimary }]}>{label}</Text>
      <View style={styles.stepperControls}>
        <TouchableOpacity
          onPress={onDec}
          style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
        >
          <Ionicons name="remove" size={18} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.stepValue, { color: colors.primary }]}>{valueLabel}</Text>
        <TouchableOpacity
          onPress={onInc}
          style={[styles.stepBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
        >
          <Ionicons name="add" size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.topBar, { borderBottomColor: colors.borderSubtle }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: colors.textPrimary }]}>Customize Wallpaper</Text>
        <TouchableOpacity
          onPress={() =>
            Alert.alert('Reset Design', 'Restore the default Quranic Moments layout?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Reset', onPress: () => resetStyleConfig() },
            ])
          }
          style={[styles.resetBtn, { borderColor: colors.border }]}
        >
          <Text style={[styles.resetText, { color: colors.textSecondary }]}>Reset</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.previewWrap}>
          <LockScreenPreview
            wallpaper={activeWallpaper}
            ayah={currentAyah}
            styleConfig={styleConfig}
            compact
          />
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Preset Layouts</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
            {WALLPAPER_PRESETS.map((preset) => {
              const active = styleConfig.presetId === preset.id;
              return (
                <TouchableOpacity
                  key={preset.id}
                  onPress={() =>
                    updateStyleConfig({
                      ...preset.config,
                      presetId: preset.id,
                    })
                  }
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.presetLabel,
                      { color: active ? colors.textOnPrimary : colors.textPrimary },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Typography Font</Text>
          <View style={styles.optionWrap}>
            {ENGLISH_FONT_OPTIONS.map((font) => {
              const active = styleConfig.englishFont === font.id;
              return (
                <TouchableOpacity
                  key={font.id}
                  onPress={() => updateStyleConfig({ englishFont: font.id, presetId: 'custom' })}
                  style={[
                    styles.fontCard,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.borderSubtle,
                    },
                  ]}
                >
                  <Text style={[styles.fontCardTitle, { color: colors.textPrimary }]}>{font.label}</Text>
                  <Text style={[styles.fontCardSub, { color: colors.textMuted }]}>{font.subtitle}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Sizes &amp; Spacing</Text>
          {renderStepper(
            'Verse Text Size',
            `${styleConfig.englishFontSize} pt`,
            () =>
              updateStyleConfig({
                englishFontSize: Math.max(11, styleConfig.englishFontSize - 1),
                presetId: 'custom',
              }),
            () =>
              updateStyleConfig({
                englishFontSize: Math.min(28, styleConfig.englishFontSize + 1),
                presetId: 'custom',
              })
          )}
          {renderStepper(
            'Line Spacing',
            `${styleConfig.lineSpacing.toFixed(1)}x`,
            () =>
              updateStyleConfig({
                lineSpacing: Math.max(1.1, Number((styleConfig.lineSpacing - 0.1).toFixed(1))),
                presetId: 'custom',
              }),
            () =>
              updateStyleConfig({
                lineSpacing: Math.min(2.0, Number((styleConfig.lineSpacing + 0.1).toFixed(1))),
                presetId: 'custom',
              })
          )}
          {renderStepper(
            'Backdrop Opacity',
            `${Math.round(styleConfig.textBackgroundOpacity * 100)}%`,
            () =>
              updateStyleConfig({
                textBackgroundOpacity: Math.max(
                  0,
                  Number((styleConfig.textBackgroundOpacity - 0.08).toFixed(2))
                ),
                presetId: 'custom',
              }),
            () =>
              updateStyleConfig({
                textBackgroundOpacity: Math.min(
                  0.85,
                  Number((styleConfig.textBackgroundOpacity + 0.08).toFixed(2))
                ),
                presetId: 'custom',
              })
          )}
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Alignment &amp; Position</Text>
          <View style={styles.segmentRow}>
            {(['left', 'center', 'right'] as TextAlignment[]).map((align) => {
              const active = styleConfig.textAlignment === align;
              return (
                <TouchableOpacity
                  key={align}
                  onPress={() => updateStyleConfig({ textAlignment: align, presetId: 'custom' })}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? colors.textOnPrimary : colors.textPrimary },
                    ]}
                  >
                    {align.charAt(0).toUpperCase() + align.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.segmentRow, { marginTop: 8 }]}>
            {(['top', 'center', 'bottom'] as VerticalPosition[]).map((pos) => {
              const active = styleConfig.textPosition === pos;
              return (
                <TouchableOpacity
                  key={pos}
                  onPress={() => updateStyleConfig({ textPosition: pos, presetId: 'custom' })}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? colors.textOnPrimary : colors.textPrimary },
                    ]}
                  >
                    {pos.charAt(0).toUpperCase() + pos.slice(1)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {renderStepper(
            'Fine Vertical Offset',
            `${styleConfig.verticalOffsetPercent > 0 ? '+' : ''}${styleConfig.verticalOffsetPercent}%`,
            () =>
              updateStyleConfig({
                verticalOffsetPercent: Math.max(-25, styleConfig.verticalOffsetPercent - 3),
                presetId: 'custom',
              }),
            () =>
              updateStyleConfig({
                verticalOffsetPercent: Math.min(25, styleConfig.verticalOffsetPercent + 3),
                presetId: 'custom',
              })
          )}
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Verse Text Color</Text>
          <View style={styles.swatchRow}>
            {TEXT_COLOR_SWATCHES.map((swatch) => {
              const active = styleConfig.textColor === swatch.value;
              return (
                <TouchableOpacity
                  key={swatch.value}
                  onPress={() => updateStyleConfig({ textColor: swatch.value, presetId: 'custom' })}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: swatch.value,
                      borderColor: active ? colors.gold : colors.border,
                      borderWidth: active ? 3 : 1,
                    },
                  ]}
                />
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.controlLabel, { color: colors.textPrimary }]}>
              Show Surah Reference
            </Text>
            <Switch
              value={styleConfig.showReference}
              onValueChange={(v) => updateStyleConfig({ showReference: v, presetId: 'custom' })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.cream}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.controlLabel, { color: colors.textPrimary }]}>
              Text Drop Shadow
            </Text>
            <Switch
              value={styleConfig.shadowEnabled}
              onValueChange={(v) => updateStyleConfig({ shadowEnabled: v, presetId: 'custom' })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.cream}
            />
          </View>
        </View>

        <TouchableOpacity
          disabled={isApplyingWallpaper}
          onPress={handleSaveAndApply}
          style={[styles.saveApplyBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="checkmark-done-circle-outline" size={20} color={colors.textOnPrimary} />
          <Text style={[styles.saveApplyText, { color: colors.textOnPrimary }]}>
            {isApplyingWallpaper ? 'Applying Wallpaper...' : 'Save & Apply Customized Wallpaper'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  topTitle: {
    fontSize: 18,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  resetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  resetText: {
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  scroll: {
    padding: SPACING.lg,
    paddingBottom: 36,
    gap: SPACING.md,
  },
  previewWrap: {
    width: 190,
    alignSelf: 'center',
  },
  section: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
  },
  presetRow: {
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  presetLabel: {
    fontSize: 12.5,
    fontFamily: 'Inter_600SemiBold',
  },
  optionWrap: {
    gap: 8,
  },
  fontCard: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  fontCardTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  fontCardSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  controlLabel: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 52,
    textAlign: 'center',
    fontSize: 13.5,
    fontFamily: 'Inter_700Bold',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  saveApplyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: RADII.pill,
  },
  saveApplyText: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
  },
});
