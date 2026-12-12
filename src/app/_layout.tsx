import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { UpdateModal } from '@/components/UpdateModal';
import { COLORS } from '@/constants/theme';
import { useAlarms } from '@/hooks/useAlarms';
import { useGitHubUpdater } from '@/hooks/useGitHubUpdater';
import { alarmService } from '@/services/alarmService';

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { ringingState } = useAlarms();
  const updater = useGitHubUpdater();

  // Sync native ForegroundService ringing flag on mount & foreground resume
  useEffect(() => {
    void alarmService.syncNativeRingingState();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void alarmService.syncNativeRingingState();
      }
    });
    return () => sub.remove();
  }, []);

  // If an alarm is actively ringing (e.g. after reboot or notification launch),
  // immediately take over with the ringing screen.
  useEffect(() => {
    if (ringingState.isCurrentlyRinging && pathname !== '/ringing') {
      router.replace({
        pathname: '/ringing',
        params: { alarmId: ringingState.activeAlarmId ?? '' },
      });
    }
  }, [ringingState.isCurrentlyRinging, ringingState.activeAlarmId, pathname, router]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.background },
          headerTintColor: COLORS.textPrimary,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: COLORS.background },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="edit-alarm"
          options={{
            title: 'Configure Alarm',
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="onboarding"
          options={{
            title: 'Permissions & Protections',
          }}
        />
        <Stack.Screen
          name="stats"
          options={{
            title: 'Morning Stats',
          }}
        />
        <Stack.Screen
          name="ringing"
          options={{
            headerShown: false,
            gestureEnabled: false,
            animation: 'fade',
          }}
        />
      </Stack>

      {!ringingState.isCurrentlyRinging ? (
        <UpdateModal
          visible={updater.modalVisible}
          update={updater.update}
          status={updater.status}
          downloadProgress={updater.downloadProgress}
          errorMessage={updater.errorMessage}
          onDismiss={updater.dismissUpdate}
          onUpdateNow={updater.startDownloadAndInstall}
        />
      ) : null}
    </>
  );
}
