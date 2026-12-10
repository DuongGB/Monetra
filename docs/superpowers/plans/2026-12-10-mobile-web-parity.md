# Monetra Mobile Web Parity Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan. Steps use checkboxes for tracking.

**Goal:** Open the full responsive Monetra experience in the existing Expo app on iOS and Android.

**Architecture:** A single Expo entry hosts the configured Monetra origin in a WebView. Next.js supplies pages, navigation, and authentication. The native screen handles platform insets, WebView history, and connection failures.

**Tech Stack:** Expo SDK 58, React Native, React Native WebView, Vitest, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-10-mobile-web-parity-design.md`

## Global constraints

Reuse `EXPO_PUBLIC_API_URL` as the website origin and require HTTPS in release builds. Keep the versioned mobile endpoints available to older clients. Render app-level feedback in Vietnamese. Use the web session and the web app’s existing reset links.

---

### Task 1: Validate the website URL

**Files**

- Create `apps/mobile/src/website-url.ts` for origin validation.
- Create `tests/unit/mobile-website-url.test.ts` for invalid config and navigation targets.

**Interfaces**

- `parseWebUrl(value: string): URL | null` returns an HTTP or HTTPS URL with no embedded credentials.
- `getWebsiteOrigin(value: string | undefined, development: boolean): string | null` returns a normalized, permitted origin.

- [x] **Write and run the URL regression tests.** Exercise these cases before adding the helper.

```ts
expect(getWebsiteOrigin('https://Monetra.example:443/', false)).toBe('https://monetra.example');
expect(getWebsiteOrigin('http://192.168.1.10:3000', true)).toBe('http://192.168.1.10:3000');
expect(getWebsiteOrigin('http://192.168.1.10:3000', false)).toBeNull();
expect(getWebsiteOrigin('https://monetra.example/login', false)).toBeNull();
expect(parseWebUrl('https://monetra.example@elsewhere.example/')).toBeNull();
expect(parseWebUrl('file:///tmp/test')).toBeNull();
```

- [x] **Implement and rerun the tests.** Parse with the URL implementation installed by Expo. Take the origin only when the parsed URL is exactly that origin plus `/`. Allow plain HTTP during development for loopback, private IPv4 addresses, and `.local` hosts.

```ts
const url = value ? parseWebUrl(value) : null;
if (!url || url.href !== `${url.origin}/`) return null;
if (url.protocol === 'https:') return url.origin;
return development && localHost.test(url.hostname) ? url.origin : null;
```

Run `pnpm exec vitest run --project unit tests/unit/mobile-website-url.test.ts` and expect all cases to pass.

### Task 2: Switch the mobile entry to the responsive app

**Files**

- Create `apps/mobile/index.ts` to register the root component.
- Create `apps/mobile/App.tsx` for native shell rendering and event handling.
- Modify `apps/mobile/package.json`, `apps/mobile/app.json`, and `pnpm-lock.yaml` for the entry and dependencies.
- Remove the Expo Router files under `apps/mobile/app` and their app-local helpers from `apps/mobile/src` after verifying the replacement.

- [x] **Update the entry and dependencies.** Set `main` to `index.ts`, install `react-native-webview@14.0.1`, and drop the Expo Router and Secure Store plugins with their unused native-feature dependencies. Register the root with Expo.

```ts
import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
```

- [x] **Render the Monetra origin.** Use `SafeAreaProvider`, `SafeAreaView`, and iOS keyboard avoidance around a WebView with native inset adjustments disabled. Show `Đang mở Monetra…` on the initial load and `Không thể mở Monetra.` on a document or content-process failure. On **Thử lại**, mount a fresh WebView that requests the configured home URL with GET.

```tsx
<WebView
  ref={webView}
  source={{ uri: origin }}
  originWhitelist={['*']}
  onShouldStartLoadWithRequest={shouldStartLoad}
  onOpenWindow={openWindow}
  onNavigationStateChange={(state) => { canGoBack.current = state.canGoBack; }}
  allowsBackForwardNavigationGestures
  onError={showConnectionError}
  onContentProcessDidTerminate={showConnectionError}
  onRenderProcessGone={showConnectionError}
/>
```

- [x] **Wire link navigation and system Back.** Reject invalid top-level URLs, allow the configured origin, and open other HTTP and HTTPS links with `Linking.openURL`. For same-origin new windows, navigate the existing WebView with `window.location.assign` and a JSON-serialized, validated URL. Translate Android hardware Back into `goBack()` only when the WebView reports usable history.

```ts
const url = parseWebUrl(request.url);
if (!url) return false;
if (request.isTopFrame === false || url.origin === origin) return true;
openExternal(url.href);
return false;
```

- [x] **Verify the new entry and retire the old screens.** Run the mobile TypeScript check and both Expo exports with the new entry. Remove the retired routes, preferences and formatting helpers, secure-store session client, and local contract re-export. Rerun the checks after cleanup.

### Task 3: Document and verify the preview

**Files**

- Update `apps/mobile/README.md` with Expo Go setup, the website origin, and parity verification.

- [x] **Document the supported configuration.** For an HTTPS test site, set `EXPO_PUBLIC_API_URL=https://monetra-preview.example`. For local development, match the origin to `BETTER_AUTH_URL` and use the PC’s private LAN address or `http://10.0.2.2:3000` on the Android emulator. Restart Expo after editing its environment. Explain cookie separation during upgrade and the system browser password recovery flow.

- [x] **Run automated checks.** Run the unit suite and mobile typecheck, and export both native platforms with `pnpm --filter @monetra/mobile exec expo export --platform all --output-dir dist`.

- [ ] **Verify on available devices.** Compare the signed-in and signed-out screens with the phone browser, including both themes, tabs, menus, assistant, account flows, writes, reports, Back, links, and offline retry. Report any cases that lack a device or test account.

All 137 unit tests passed, web and mobile typechecks passed, and Expo exported both bundles. The Android emulator reported an unauthorized ADB connection and the Windows host had no iOS simulator. Device verification is pending.
