import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearNativeChromeOverride,
  pushNativeChromeOverride,
  resetNativeChromeStateForTest,
  syncDefaultNativeChrome,
} from '@/components/native-chrome-sync';

describe('native-chrome-sync override stack', () => {
  const posted: string[] = [];

  beforeEach(() => {
    posted.length = 0;
    resetNativeChromeStateForTest();
    vi.stubGlobal('window', {
      __monetraNotificationNonce: 'top-nonce-1',
      ReactNativeWebView: {
        postMessage(msg: string) {
          posted.push(msg);
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not clobber a newer override when an older route override unmounts', () => {
    syncDefaultNativeChrome('dark');
    const loginToken = pushNativeChromeOverride({
      statusBarStyle: 'light',
      backgroundColor: '#0c1632',
    });
    const registerToken = pushNativeChromeOverride({
      statusBarStyle: 'light',
      backgroundColor: '#300d18',
    });

    // Older /login unmounts after /register mounted: must keep /register override active
    clearNativeChromeOverride(loginToken);
    expect(JSON.parse(posted.at(-1)!)).toEqual({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#300d18',
      nonce: 'top-nonce-1',
    });

    // When /register unmounts, restores default dark theme chrome
    clearNativeChromeOverride(registerToken);
    expect(JSON.parse(posted.at(-1)!)).toEqual({
      channel: 'monetra-chrome',
      statusBarStyle: 'light',
      backgroundColor: '#0a0908',
      nonce: 'top-nonce-1',
    });
  });

  it('does not flash hardcoded light theme before ThemeProvider syncs default chrome', () => {
    const token = pushNativeChromeOverride({
      statusBarStyle: 'light',
      backgroundColor: '#0c1632',
    });
    expect(posted).toHaveLength(1);
    clearNativeChromeOverride(token);
    // Before syncDefaultNativeChrome is called, clearing override should NOT emit stale #f6f4ef
    expect(posted).toHaveLength(1);
  });
});
