'use client';

import { useEffect } from 'react';

export type NativeStatusBarStyle = 'light' | 'dark';

interface NativeChromeState {
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
}

interface WebViewBridgeWindow extends Window {
  ReactNativeWebView?: {
    postMessage: (message: string) => void;
  };
}

let defaultChrome: NativeChromeState = {
  statusBarStyle: 'dark',
  backgroundColor: '#f6f4ef',
};
let activeOverride: NativeChromeState | null = null;

function emitEffectiveChrome() {
  if (typeof window === 'undefined') return;
  const bridge = (window as WebViewBridgeWindow).ReactNativeWebView;
  if (!bridge?.postMessage) return;
  const current = activeOverride ?? defaultChrome;
  try {
    bridge.postMessage(
      JSON.stringify({
        channel: 'monetra-chrome',
        statusBarStyle: current.statusBarStyle,
        backgroundColor: current.backgroundColor,
      }),
    );
  } catch {
    // Ignore native bridge postMessage failures
  }
}

export function syncDefaultNativeChrome(resolvedTheme: 'light' | 'dark') {
  defaultChrome =
    resolvedTheme === 'dark'
      ? { statusBarStyle: 'light', backgroundColor: '#0a0908' }
      : { statusBarStyle: 'dark', backgroundColor: '#f6f4ef' };
  emitEffectiveChrome();
}

export function NativeChromeSync({
  statusBarStyle,
  backgroundColor,
  mobileOnly = false,
}: {
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
  mobileOnly?: boolean;
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = mobileOnly ? window.matchMedia('(max-width: 1023px)') : null;

    const apply = () => {
      if (!media || media.matches) {
        activeOverride = { statusBarStyle, backgroundColor };
      } else {
        activeOverride = null;
      }
      emitEffectiveChrome();
    };

    apply();
    media?.addEventListener('change', apply);
    window.addEventListener('monetra-native-ready', apply);
    return () => {
      media?.removeEventListener('change', apply);
      window.removeEventListener('monetra-native-ready', apply);
      activeOverride = null;
      emitEffectiveChrome();
    };
  }, [statusBarStyle, backgroundColor, mobileOnly]);

  return null;
}
