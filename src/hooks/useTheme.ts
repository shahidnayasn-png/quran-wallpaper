import { useColorScheme } from 'react-native';
import { AppThemeColors, resolveTheme } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';

export function useTheme(): AppThemeColors {
  const themeMode = useAppStore((s) => s.settings.themeMode);
  const systemScheme = useColorScheme();
  return resolveTheme(themeMode, systemScheme);
}

