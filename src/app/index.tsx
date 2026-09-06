import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '@/data/auth';
import { useTheme } from '@/hooks/use-theme';

export default function IndexGate() {
  const { isAuthenticated, loading } = useAuth();
  const theme = useTheme();

  useEffect(() => {
    if (loading) return;
    if (isAuthenticated) {
      router.replace('/map');
    } else {
      router.replace('/auth');
    }
  }, [isAuthenticated, loading]);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ActivityIndicator size="large" color={theme.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
