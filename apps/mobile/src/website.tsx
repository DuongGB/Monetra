import { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Platform } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';
import { Feedback } from './feedback';
import type { MobileColors } from './theme';
import { parseWebUrl } from './website-url';

function openExternal(url: string) {
  void Linking.openURL(url).catch(() => Alert.alert('Không thể mở liên kết.'));
}

export function Website({ origin, colors }: { origin: string; colors: MobileColors }) {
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
