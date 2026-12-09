import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DatabaseSetupSplash } from './src/components/DatabaseSetupModal';
import { BUNDLED_FONT_ASSETS } from './src/constants/fonts';
import { useTheme } from './src/hooks/useTheme';
import { RootNavigator } from './src/navigation/RootNavigator';
import { subscribeToNativeVerseRotations } from './src/services/nativeWallpaperBridge';
import { useAppStore } from './src/store/useAppStore';

export default function App() {
  const [fontsLoaded] = useFonts(BUNDLED_FONT_ASSETS);

  const isInitialized = useAppStore((s) => s.isInitialized);
  const initProgress = useAppStore((s) => s.initProgress);
  const initMessage = useAppStore((s) => s.initMessage);
  const initError = useAppStore((s) => s.initError);
  const initializeApp = useAppStore((s) => s.initializeApp);
  const syncFromNativeState = useAppStore((s) => s.syncFromNativeState);
  const setManualVerse = useAppStore((s) => s.setManualVerse);

  const colors = useTheme();

  useEffect(() => {
    initializeApp();
  }, [initializeApp]);

  useEffect(() => {
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncFromNativeState();
      }
    });

    const nativeUnsub = subscribeToNativeVerseRotations(() => {
      syncFromNativeState();
    });

    const notifSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        surahId?: number;
        ayahNumber?: number;
      };
      if (data?.surahId && data?.ayahNumber) {
        setManualVerse(Number(data.surahId), Number(data.ayahNumber));
      }
    });

    return () => {
      appSub.remove();
      nativeUnsub();
      notifSub.remove();
    };
  }, [syncFromNativeState, setManualVerse]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={colors.mode === 'dark' ? 'light' : 'dark'} />
        {!fontsLoaded || !isInitialized ? (
          <DatabaseSetupSplash
            progress={initProgress}
            message={fontsLoaded ? initMessage : 'Loading typography...'}
            error={initError}
            onRetry={initializeApp}
          />
        ) : (
          <RootNavigator />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
