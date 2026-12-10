# Monetra mobile web parity

## Goal

Open the same Monetra experience on iOS, Android, and a phone browser. The responsive Next.js app supplies the layout, Vietnamese copy, typography, colors, controls, navigation, account data, and feature behavior. Changes deployed to the web app reach mobile users through the same URL.

## Approaches

- **Expo WebView (selected).** Load the responsive Monetra website inside the existing Expo app. Users get the same screens and interactions on all platforms. The phone needs a connection to the Monetra server, as it does for current mobile account data.
- **React Native implementation.** Rebuild the web screens and add mobile API support for the missing features. This gives more control over native interactions and creates a second set of screens and flows to implement and maintain.

## Experience

- On launch, users see Monetra’s web sign-in or the signed-in dashboard. The website supplies its mobile header and bottom bar: **Tổng quan · Giao dịch · + · Báo cáo · Ví**. The website also supplies its utility menu for **Danh mục**, **Hướng dẫn**, and **Cài đặt**.
- The app displays every responsive Monetra route. That includes transaction quick add, filtering, and editing, wallet and category management, report charts and filters, user preferences and account deletion, and the assistant and guide.
- Web sign-in, email-code registration, password recovery, session expiration, and sign-out use the same account flow and database as the website. The embedded browser persists its own web session across app restarts. Users upgrading from the native sign-in sign in once in the embedded browser. Password recovery email links open in the phone’s browser, where the user can complete recovery and then return to the app to sign in.
- The app accommodates system status bars, home indicators, and the on-screen keyboard. Setup, startup, and connection failures show brief Vietnamese feedback with a retry for recoverable errors. Ordinary website messages and form errors appear in the website as usual.

## Implementation

- Make the WebView the Expo entry screen. Retire the native routes and their app-local client and authentication code once the new flow passes verification. Keep the server’s versioned mobile endpoints available to devices still running the previous release.
- Install the `react-native-webview` version recommended by the mobile package’s installed Expo SDK. Reuse `EXPO_PUBLIC_API_URL` as the website origin so existing development setup continues to work. Document that it must point to a reachable Monetra website, with its matching `BETTER_AUTH_URL`. Require HTTPS in release builds and use a supported local preview setup for development.
- Validate the configured origin before the first load. Keep same-origin top-level navigation in the app, including same-origin links that request another window. Open external HTTP and HTTPS links in the system browser. Let Android Back and iOS back gestures use web history where available. Use the embedded browser’s normal cookie storage for authentication and its normal web permissions.
- Let the website render the application canvas and navigation. The Expo screen manages safe areas and keyboard behavior around the WebView. If a phone-specific issue requires a web change, keep the fix in the responsive web UI and verify it in a phone browser too.
- Keep native error feedback at the app or document level. Retrying a transport failure should reload a safe page and avoid resubmitting a form. The implementation chooses the component structure and platform event handling based on the installed SDK.

[Expo WebView documentation](https://docs.expo.dev/versions/latest/sdk/webview/) · [React Native WebView reference](https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md)

## Verification

1. Run the mobile TypeScript check and produce iOS and Android Expo exports.
2. With the same test account, compare the Expo app and web browser at phone widths in light and dark mode. Check the dashboard, bottom tabs, add action, utility menu, and assistant and verify that the keyboard and safe areas leave controls usable.
3. Exercise sign-in, restart with an active session, sign-out, registration, and password recovery. Verify that wallet, category, and transaction changes made in one client appear in the other, and that report filters and charts render on both platforms. Use disposable test data for account deletion.
4. Check platform Back behavior after client-side navigation, same-origin and external links, startup while offline, and retry after reconnecting on iOS and Android. Report any device checks the available preview environment cannot run.
