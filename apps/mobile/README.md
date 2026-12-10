# Monetra for Android and iOS

Daily summary push notifications require a configured development/release build; Expo Go is a website preview only. See [notification setup](../../docs/daily-summary-notifications.md) for project identity, platform credentials, device opt-in, and verification.

The Expo app opens the responsive Monetra website. Sign in with the same account you use in a browser. If you upgraded from the previous mobile app, sign in once to start a web session in Expo. Password reset email links open in your phone’s browser. After resetting your password, return to Monetra and sign in.

## Run the preview

Use Node.js 22.13 or later and Expo Go with support for SDK 58. Run `pnpm install` from the repository root.

1. Copy `.env.example` to `apps/mobile/.env.local`. Set `EXPO_PUBLIC_API_URL` to the origin of a Monetra deployment you can reach on your phone, such as `https://monetra-preview.example`. The server’s `BETTER_AUTH_URL` must match this origin.
2. Run `pnpm --filter @monetra/mobile start` from the repository root. Scan the QR code with Camera on iPhone or Expo Go on Android. You can also run `npm --prefix apps/mobile start`, or `npx expo start` after changing into `apps/mobile`.
3. Sign in with a test account. If Expo Go’s floating gear covers a Monetra button, open its menu and turn off **Tools button**.

For a LAN development preview, point the web app at a disposable Postgres database, run `pnpm db:migrate`, and start Next.js with `pnpm dev --hostname 0.0.0.0`. Set `BETTER_AUTH_URL` and `EXPO_PUBLIC_API_URL` to the PC’s LAN origin, for example `http://192.168.1.10:3000`. Both devices must be able to reach that address. An Android Studio emulator can use `http://10.0.2.2:3000`. If the preview runtime blocks local HTTP, use an HTTPS preview deployment. Release builds require HTTPS.

## Verify on a phone

Compare the app and the phone browser with the same test account. Check both themes, **Tổng quan**, **Giao dịch**, the center **+**, **Báo cáo**, **Ví**, and the utility menu. Verify that the keyboard leaves form controls usable. Create a transaction in the app and check it on the web. Open the assistant, try a report filter, and check sign-out and sign-in across an app restart.

Check Android Back and iOS swipe Back after switching screens. Restart the app while offline, reconnect, and use **Thử lại** to reopen Monetra.

## Checks

```sh
pnpm --filter @monetra/mobile typecheck
pnpm --filter @monetra/mobile export:ios
pnpm --filter @monetra/mobile export:android
```
