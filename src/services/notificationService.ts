import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { selectNextVerse } from './verseSelectionEngine';
import { VerseSourceFilter } from '../types';

const DAILY_REMINDER_CHANNEL_ID = 'quranic-daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(DAILY_REMINDER_CHANNEL_ID, {
      name: 'Daily Quran Reminders',
      description: 'Gentle daily Quranic verse reflections',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  await ensureNotificationChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
}

export async function scheduleDailyQuranReminder(params: {
  enabled: boolean;
  hour: number;
  minute: number;
  filter: VerseSourceFilter;
}): Promise<{ scheduled: boolean; permissionGranted: boolean }> {
  await Notifications.cancelAllScheduledNotificationsAsync();

  if (!params.enabled) {
    return { scheduled: false, permissionGranted: true };
  }

  const granted = await requestNotificationPermissions();
  if (!granted) {
    return { scheduled: false, permissionGranted: false };
  }

  const sampleVerse = await selectNextVerse(params.filter, null, 20, false);
  const title = sampleVerse
    ? `Surah ${sampleVerse.surahNameEnglish ?? sampleVerse.surahId} ${sampleVerse.surahId}:${sampleVerse.ayahNumber}`
    : 'Daily Quranic Moment';
  const body = sampleVerse
    ? `${sampleVerse.englishTranslation}`
    : 'Open Quranic Moments to reflect on today’s verse.';

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: sampleVerse
        ? {
            surahId: sampleVerse.surahId,
            ayahNumber: sampleVerse.ayahNumber,
            ayahId: sampleVerse.id,
          }
        : {},
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: params.hour,
      minute: params.minute,
    },
  });

  return { scheduled: true, permissionGranted: true };
}

export async function sendTestReminderNotification(filter: VerseSourceFilter): Promise<boolean> {
  const granted = await requestNotificationPermissions();
  if (!granted) return false;

  const verse = await selectNextVerse(filter, null, 20, false);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: verse
        ? `Quranic Moment • ${verse.surahNameEnglish ?? `Surah ${verse.surahId}`} ${verse.surahId}:${verse.ayahNumber}`
        : 'Quranic Moments',
      body: verse ? verse.englishTranslation : 'Reflect on the Quran today.',
      data: verse
        ? { surahId: verse.surahId, ayahNumber: verse.ayahNumber, ayahId: verse.id }
        : {},
    },
    trigger: null,
  });
  return true;
}
