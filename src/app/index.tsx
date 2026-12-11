import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '@/constants/theme';
import { getAppVersionInfo } from '@/services/appInfo';
import { alarmStorage } from '@/services/storage';

export default function HomeScreen() {
  const appInfo = getAppVersionInfo();
  const alarms = alarmStorage.getAlarms();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Atech Alarm</Text>
      <Text style={styles.subtitle}>
        v{appInfo.version} (build {appInfo.buildVersion}) • {alarms.length} alarms stored
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
});
