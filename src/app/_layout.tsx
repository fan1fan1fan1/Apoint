import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect, useState } from 'react';

import { AuthProvider } from '@/data/auth';
import { restoreIfEmpty } from '@/data/backup';
import { SettingsProvider } from '@/data/settings';
import { FootprintProvider } from '@/data/store';

SplashScreen.preventAutoHideAsync();

const AppTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#FFFFFF',
    card: '#FFFFFF',
    text: '#1E293B',
    primary: '#0EA5E9',
    border: '#E2E8F0',
  },
};

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // 重装后本机没有账号时，先从公共下载目录把账号 / 密码 / 足迹读回来，再渲染页面
    restoreIfEmpty().finally(() => {
      setReady(true);
      SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return null;

  return (
    <ThemeProvider value={AppTheme}>
      <SettingsProvider>
        <AuthProvider>
          <FootprintProvider>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="auth" />
                <Stack.Screen name="map" options={{ headerShown: false }} />
                <Stack.Screen name="visit/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="profile" options={{ headerShown: false }} />
                <Stack.Screen name="settings" options={{ headerShown: false }} />
                <Stack.Screen name="echo" options={{ headerShown: false }} />
                <Stack.Screen name="about" options={{ headerShown: false }} />
                <Stack.Screen name="timeline" options={{ headerShown: false }} />
                <Stack.Screen name="faq" options={{ headerShown: false }} />
                <Stack.Screen name="offline-map" options={{ headerShown: false }} />
              </Stack>
            </GestureHandlerRootView>
          </FootprintProvider>
        </AuthProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}
