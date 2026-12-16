import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect } from 'react';

import { AuthProvider } from '@/data/auth';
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
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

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
