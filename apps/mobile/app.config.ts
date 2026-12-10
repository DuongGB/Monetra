import type { ConfigContext, ExpoConfig } from 'expo/config';
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config, name: 'Monetra', slug: 'monetra-mobile',
  icon: '../../src/app/icon.png',
  ios: { ...config.ios, ...(process.env.EXPO_PUBLIC_IOS_BUNDLE_IDENTIFIER ? { bundleIdentifier: process.env.EXPO_PUBLIC_IOS_BUNDLE_IDENTIFIER } : {}) },
  android: { ...config.android, ...(process.env.EXPO_PUBLIC_ANDROID_PACKAGE ? { package: process.env.EXPO_PUBLIC_ANDROID_PACKAGE } : {}), ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}) },
  extra: { ...config.extra, ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID ? { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } } : {}) },
});
