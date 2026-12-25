import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, useColorScheme, View } from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import type { NativeStatusBarStyle } from './src/chrome-bridge';
import { Feedback } from './src/feedback';
import { dark, light } from './src/theme';
import { Website } from './src/website';
import { getWebsiteOrigin } from './src/website-url';

const websiteOrigin = getWebsiteOrigin(process.env.EXPO_PUBLIC_API_URL, __DEV__);

interface ChromeOverride {
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
}

function AppContent() {
  const isDark = useColorScheme() === 'dark';
  const colors = isDark ? dark : light;
  const insets = useSafeAreaInsets();
  const [chromeOverride, setChromeOverride] = useState<ChromeOverride | null>(null);

  const effectiveStatusBarStyle: NativeStatusBarStyle =
    chromeOverride?.statusBarStyle ?? (isDark ? 'light' : 'dark');
  const effectiveBackground = chromeOverride?.backgroundColor ?? colors.background;

  if (!websiteOrigin) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
          <Feedback
            text="Cần cấu hình EXPO_PUBLIC_API_URL với địa chỉ trang web Monetra."
            colors={colors}
          />
        </SafeAreaView>
      </>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: effectiveBackground }]}>
      <StatusBar style={effectiveStatusBarStyle} animated />
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Website
          origin={websiteOrigin}
          colors={colors}
          backgroundColor={effectiveBackground}
          insets={{ top: insets.top, bottom: insets.bottom }}
          onChromeChange={setChromeOverride}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
