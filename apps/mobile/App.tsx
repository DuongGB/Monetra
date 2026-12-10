import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { WebView, type WebViewProps } from 'react-native-webview';
import { getWebsiteOrigin, parseWebUrl } from './src/website-url';

const websiteOrigin = getWebsiteOrigin(process.env.EXPO_PUBLIC_API_URL, __DEV__);
const light = { background: '#f6f4ef', text: '#181614', primary: '#0a3d2b', onPrimary: '#ffffff' };
const dark = { background: '#0a0908', text: '#f7f5f0', primary: '#3eb586', onPrimary: '#052419' };

function openExternal(url: string) {
  void Linking.openURL(url).catch(() => Alert.alert('Không thể mở liên kết.'));
}

function Feedback({
  text,
  colors,
  loading = false,
  onRetry,
}: {
  text: string;
  colors: typeof light;
  loading?: boolean;
  onRetry?: () => void;
}) {
  return (
    <View style={[styles.feedback, { backgroundColor: colors.background }]}>
      {loading && <ActivityIndicator color={colors.primary} />}
      <Text
        accessibilityRole={loading ? undefined : 'alert'}
        accessibilityLiveRegion="polite"
        style={[styles.message, { color: colors.text }]}
      >
        {text}
      </Text>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>Thử lại</Text>
        </Pressable>
      )}
    </View>
  );
}

function Website({ origin, colors }: { origin: string; colors: typeof light }) {
  const webView = useRef<WebView<object>>(null);
  const canGoBack = useRef(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current || !webView.current) return false;
      webView.current.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  const shouldStartLoad: NonNullable<WebViewProps['onShouldStartLoadWithRequest']> = (request) => {
    const url = parseWebUrl(request.url);
    if (!url) return false;
    if (request.isTopFrame === false || url.origin === origin) return true;
    openExternal(url.href);
    return false;
  };

  const openWindow: NonNullable<WebViewProps['onOpenWindow']> = ({ nativeEvent }) => {
    const url = parseWebUrl(nativeEvent.targetUrl);
    if (!url) return;
    if (url.origin === origin) {
      webView.current?.injectJavaScript(
        `window.location.assign(${JSON.stringify(url.href)}); true;`,
      );
    } else {
      openExternal(url.href);
    }
  };

  function showConnectionError() {
    canGoBack.current = false;
    setUnavailable(true);
  }

  if (unavailable) {
    return (
      <Feedback
        text="Không thể mở Monetra. Kiểm tra kết nối rồi thử lại."
        colors={colors}
        onRetry={() => setUnavailable(false)}
      />
    );
  }

  return (
    <WebView<object>
      ref={webView}
      source={{ uri: origin }}
      style={{ backgroundColor: colors.background }}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      originWhitelist={['*']}
      allowFileAccess={false}
      thirdPartyCookiesEnabled={false}
      onShouldStartLoadWithRequest={shouldStartLoad}
      onOpenWindow={openWindow}
      onNavigationStateChange={(state) => {
        const destination = parseWebUrl(state.url);
        if (Platform.OS === 'android' && destination && destination.origin !== origin) {
          webView.current?.stopLoading();
          showConnectionError();
          return;
        }
        canGoBack.current = state.canGoBack;
      }}
      allowsBackForwardNavigationGestures
      onError={showConnectionError}
      onHttpError={({ nativeEvent }) => {
        if ([502, 503, 504].includes(nativeEvent.statusCode)) showConnectionError();
      }}
      onContentProcessDidTerminate={showConnectionError}
      onRenderProcessGone={showConnectionError}
      startInLoadingState
      renderLoading={() => <Feedback text="Đang mở Monetra…" colors={colors} loading />}
    />
  );
}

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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  feedback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  message: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { minHeight: 48, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 20 },
  buttonLabel: { fontSize: 16, fontWeight: '600' },
});
