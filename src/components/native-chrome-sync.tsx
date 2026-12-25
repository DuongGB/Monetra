'use client';

import { useEffect } from 'react';

export type NativeStatusBarStyle = 'light' | 'dark';

export interface NativeChromeState {
  statusBarStyle: NativeStatusBarStyle;
  backgroundColor: string;
}

interface OverrideEntry {
  state: NativeChromeState;
}

interface WebViewBridgeWindow extends Window {
  __monetraNotificationNonce?: string;
  ReactNativeWebView?: {
    postMessage: (message: string) => void;
  };
}

let defaultChrome: NativeChromeState | null = null;
const overrideStack: OverrideEntry[] = [];

function emitEffectiveChrome() {
  if (typeof window === 'undefined') return;
  const win = window as WebViewBridgeWindow;
  const bridge = win.ReactNativeWebView;
  if (!bridge?.postMessage) return;

  const topOverride = overrideStack[overrideStack.length - 1]?.state ?? null;
  const current = topOverride ?? defaultChrome;
  if (!current) return;

  const payload: {
    channel: 'monetra-chrome';
    statusBarStyle: NativeStatusBarStyle;
    backgroundColor: string;
    nonce?: string;
  } = {
    channel: 'monetra-chrome',
    statusBarStyle: current.statusBarStyle,
    backgroundColor: current.backgroundColor,
  };
  if (typeof win.__monetraNotificationNonce === 'string') {
    payload.nonce = win.__monetraNotificationNonce;
  }

  try {
    bridge.postMessage(JSON.stringify(payload));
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

export function pushNativeChromeOverride(state: NativeChromeState): symbol {
  const entry: OverrideEntry = { state };
  overrideStack.push(entry);
  emitEffectiveChrome();
  const token = Symbol('native-chrome-override');
  tokenMap.set(token, entry);
  return token;
}

const tokenMap = new Map<symbol, OverrideEntry>();

export function clearNativeChromeOverride(token: symbol) {
  const entry = tokenMap.get(token);
  if (!entry) return;
  tokenMap.delete(token);
  const idx = overrideStack.indexOf(entry);
  if (idx !== -1) {
    overrideStack.splice(idx, 1);
  }
  emitEffectiveChrome();
}

export function resetNativeChromeStateForTest() {
  defaultChrome = null;
  overrideStack.length = 0;
  tokenMap.clear();
}

export function NativeChromeSync({
  statusBarStyle,
  backgroundColor,
  mobileOnly = false,
}: NativeChromeState & {
  mobileOnly?: boolean;
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = mobileOnly ? window.matchMedia('(max-width: 1023px)') : null;
    let activeToken: symbol | null = null;

    const apply = () => {
      if (!media || media.matches) {
        if (activeToken) clearNativeChromeOverride(activeToken);
        activeToken = pushNativeChromeOverride({ statusBarStyle, backgroundColor });
      } else if (activeToken) {
        clearNativeChromeOverride(activeToken);
        activeToken = null;
      }
    };

    apply();
    media?.addEventListener('change', apply);
    window.addEventListener('monetra-native-ready', apply);
    return () => {
      media?.removeEventListener('change', apply);
      window.removeEventListener('monetra-native-ready', apply);
      if (activeToken) {
        clearNativeChromeOverride(activeToken);
        activeToken = null;
      }
    };
  }, [statusBarStyle, backgroundColor, mobileOnly]);

  return null;
}
