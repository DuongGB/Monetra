import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView, Platform, StyleSheet, useColorScheme } from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { Feedback } from './src/feedback';
import { dark, light } from './src/theme';
import { Website } from './src/website';
import { getWebsiteOrigin } from './src/website-url';

const websiteOrigin = getWebsiteOrigin(process.env.EXPO_PUBLIC_API_URL, __DEV__);

export default function App() {
  const isDark = useColorScheme() === 'dark';
  const colors = isDark ? dark : light;

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {websiteOrigin ? (
            <Website origin={websiteOrigin} colors={colors} />
          ) : (
            <Feedback
              text="Cần cấu hình EXPO_PUBLIC_API_URL với địa chỉ trang web Monetra."
              colors={colors}
            />
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
