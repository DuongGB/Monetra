import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Linking, Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { WebView, type WebViewProps } from 'react-native-webview';
import { parseChromeMessage, type NativeStatusBarStyle } from './chrome-bridge';
import { Feedback } from './feedback';
import type { MobileColors } from './theme';
import { parseWebUrl } from './website-url';
import { parseNotificationRequest, PendingNotificationTarget } from './notification-bridge';
import { handleNotificationBridgeMessage, initializeNativeNotifications } from './notifications';

function openExternal(url: string) {
  void Linking.openURL(url).catch(() => Alert.alert('Không thể mở liên kết.'));
}

function buildSafeAreaCssScript(top: number, bottom: number): string {
  const safeTop = Math.max(0, Math.round(top));
  const safeBottom = Math.max(0, Math.round(bottom));
  return `document.documentElement.style.setProperty('--monetra-safe-top','${safeTop}px');document.documentElement.style.setProperty('--monetra-safe-bottom','${safeBottom}px');true;`;
}

export function Website({
  origin,
  colors,
  insets = { top: 0, bottom: 0 },
  onChromeChange,
}: {
  origin: string;
  colors: MobileColors;
  insets?: { top: number; bottom: number };
  onChromeChange?: (chrome: { statusBarStyle: NativeStatusBarStyle; backgroundColor: string } | null) => void;
}) {
  const webView = useRef<WebView<object>>(null);
  const canGoBack = useRef(false);
  const [unavailable, setUnavailable] = useState(false);
  const currentUrl = useRef(origin);
  const ready = useRef(false);
  const accountReady = useRef(false);
  const [nonce] = useState(() => randomUUID());
  const pendingTarget = useRef(new PendingNotificationTarget());

  const openPendingTarget = () => {
    const path = pendingTarget.current.take(ready.current && accountReady.current);
    if (path) webView.current?.injectJavaScript(`window.location.assign(${JSON.stringify(origin)} + ${JSON.stringify(path)}); true;`);
  };

  useEffect(() => {
    const stop = initializeNativeNotifications(data => { pendingTarget.current.set(data); openPendingTarget(); });
    const resume = AppState.addEventListener('change', state => {
      if (state === 'active' && ready.current) webView.current?.injectJavaScript("window.dispatchEvent(new Event('monetra-native-ready')); true;");
    });
    return () => { stop(); resume.remove(); };
    // The deployment origin is fixed for this shell's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin]);

  useEffect(() => {
    if (!ready.current) return;
    webView.current?.injectJavaScript(buildSafeAreaCssScript(insets.top, insets.bottom));
  }, [insets.top, insets.bottom]);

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
    onChromeChange?.(null);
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

  const safeAreaInit = buildSafeAreaCssScript(insets.top, insets.bottom);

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
      injectedJavaScriptBeforeContentLoaded={`if (window.top === window && window.location.origin === ${JSON.stringify(origin)}) { Object.defineProperty(window, '__monetraNotificationNonce', { value: ${JSON.stringify(nonce)}, configurable: true }); ${safeAreaInit} } true;`}
      injectedJavaScriptBeforeContentLoadedForMainFrameOnly
      onLoadStart={() => {
        ready.current = false;
        accountReady.current = false;
        onChromeChange?.(null);
      }}
      onLoadEnd={() => {
        if (parseWebUrl(currentUrl.current)?.origin !== origin) return;
        ready.current = true;
        webView.current?.injectJavaScript(`if (window.top === window && window.location.origin === ${JSON.stringify(origin)}) { if (!window.__monetraNotificationNonce) Object.defineProperty(window, '__monetraNotificationNonce', { value: ${JSON.stringify(nonce)}, configurable: true }); ${safeAreaInit} window.dispatchEvent(new Event('monetra-native-ready')); } true;`);
        openPendingTarget();
      }}
      onMessage={async ({ nativeEvent }) => {
        const chrome = parseChromeMessage(nativeEvent.data, nativeEvent.url, origin);
        if (chrome) {
          onChromeChange?.({
            statusBarStyle: chrome.statusBarStyle,
            backgroundColor: chrome.backgroundColor,
          });
          return;
        }
        const message = parseNotificationRequest(nativeEvent.data, nativeEvent.url, origin, nonce);
        if (!message || parseWebUrl(currentUrl.current)?.origin !== origin) return;
        const response = await handleNotificationBridgeMessage(nativeEvent.data, nativeEvent.url, origin, nonce);
        if (!response || parseWebUrl(currentUrl.current)?.origin !== origin) return;
        if (message.action === 'disable') pendingTarget.current.clear();
        if (message.action === 'account-ready') { accountReady.current = true; openPendingTarget(); }
        webView.current?.injectJavaScript(`if (window.location.origin === ${JSON.stringify(origin)}) window.dispatchEvent(new CustomEvent('monetra-notification-response', { detail: ${response} })); true;`);
      }}
      onNavigationStateChange={(state) => {
        const destination = parseWebUrl(state.url);
        currentUrl.current = state.url;
        if (destination && ['/login', '/two-factor', '/verify-email'].includes(destination.pathname)) {
          accountReady.current = false;
        }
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
