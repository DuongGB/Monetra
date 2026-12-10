# Monetra for Android and iOS

Both mobile platforms use the same Monetra account and Next.js backend as the web app. Run the preview with Node.js 22.13 or later and Expo Go for SDK 58.

## Run the preview

Expo is installed in `apps/mobile`. From the repository root, run `npm --prefix apps/mobile start` or `pnpm --filter @monetra/mobile start`. To use `npx expo start` directly, change into `apps/mobile` first. A legacy Expo CLI warning at the repository root means the command ran outside the mobile package. In Expo Go, **Supported SDK 58.0.0** is the SDK version to check.

1. Run `pnpm install` at the repository root. Point `DATABASE_URL` and `DATABASE_URL_UNPOOLED` at the same disposable local Postgres database and run `pnpm db:migrate`.
2. On a trusted Wi-Fi network, set `BETTER_AUTH_URL` to the Windows PC’s LAN URL, such as `http://192.168.1.10:3000`. Start the web app with `pnpm dev --hostname 0.0.0.0`. Open that URL to sign in to the web app using a test account in the preview database. You can create one through the web registration flow with a configured test inbox.
3. Copy `.env.example` to `.env.local` in `apps/mobile` and set `EXPO_PUBLIC_API_URL` to the same LAN URL. Install [Expo Go](https://expo.dev/go) on each phone. Use `pnpm --filter @monetra/mobile exec expo login` and sign in to Expo Go with the same Expo account.
4. Run `pnpm --filter @monetra/mobile start` at the repository root. Scan the QR code with the Camera app on iPhone or the scanner in Expo Go on Android. Sign in with the same Monetra test account on each device. If a phone cannot reach the backend, open the web URL in its browser. On iPhone, also check the Expo Go Local Network permission.

If Expo Go’s floating gear covers a Monetra button, open the gear menu and turn off **Tools button**.

For an Android Studio emulator, press `a` in the Expo terminal to open the preview. To reach a backend on the development machine over the emulator’s loopback alias, use `http://10.0.2.2:3000` for `EXPO_PUBLIC_API_URL` and `BETTER_AUTH_URL` in that preview. [Android emulator networking](https://developer.android.com/studio/run/emulator-networking-address)

Open **Tổng quan** to check balances and **Giao dịch** to browse history. Create an expense, income entry, and transfer on one device, then refresh the other device and the web app and check the entries and both transfer balances. Edit the transfer on the web and pull to refresh on either phone. Try saving with Wi-Fi off and retry after reconnecting to confirm that the open draft is preserved and that only one entry is recorded. Delete the disposable account through web Settings and reopen both apps to check that they return to sign-in.

Use synthetic data for LAN previews. HTTPS is required outside local development.

If pnpm stalls while linking the mobile workspace on Windows, run `npm.cmd install --no-package-lock` inside `apps/mobile`. From that directory, use `npm.cmd exec expo login` and `npm.cmd start` for the preview.

## Checks

```sh
pnpm --filter @monetra/mobile typecheck
pnpm --filter @monetra/mobile export:ios
pnpm --filter @monetra/mobile export:android
```
