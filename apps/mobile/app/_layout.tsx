import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { apiOrigin } from '../src/client';
import { SessionProvider, useSession } from '../src/session';
import { CenterState, useColors } from '../src/ui';

function Navigation() {
  const { account, sessionError, verifySession } = useSession();
  const colors = useColors();
  if (!apiOrigin) {
    return <CenterState text="Cần cấu hình EXPO_PUBLIC_API_URL để kết nối với Monetra." />;
  }
  if (account === undefined) {
    return (
      <CenterState
        loading={!sessionError}
        text={sessionError ?? 'Đang kiểm tra phiên đăng nhập…'}
        retry={sessionError ? () => void verifySession() : undefined}
      />
    );
  }
  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.bg },
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.accent,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Protected guard={!account}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(account)}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction/[id]" options={{ title: 'Giao dịch' }} />
          <Stack.Screen
            name="transaction/edit"
            options={
              Platform.OS === 'ios'
                ? {
                    presentation: 'formSheet',
                    sheetAllowedDetents: [1],
                    sheetGrabberVisible: true,
                    gestureEnabled: false,
                    headerShown: false,
                  }
                : { headerShown: false }
            }
          />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <Navigation />
    </SessionProvider>
  );
}
