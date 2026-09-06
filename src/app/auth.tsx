import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import { useTheme } from '@/hooks/use-theme';

type Mode = 'login' | 'register';

export default function AuthScreen() {
  const theme = useTheme();
  const { login, register, loginAsGuest } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    const fn = mode === 'login' ? login : register;
    const res = await fn(username, password);
    setBusy(false);
    if (!res.ok) {
      Alert.alert('提示', res.error ?? '操作失败');
      return;
    }
    router.replace('/map');
  };

  const guest = () => {
    loginAsGuest();
    router.replace('/map');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={[styles.iconWrap, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText style={styles.icon}>🌍</ThemedText>
            </View>
            <ThemedText type="title" style={styles.title}>
              Apoint 迹点
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
              点亮你去过的每一个地方
            </ThemedText>
          </View>

          <View style={styles.form}>
            <View style={[styles.inputWrap, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="用户名"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: theme.text }]}
              />
            </View>
            <View style={[styles.inputWrap, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="密码"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry
                autoCapitalize="none"
                style={[styles.input, { color: theme.text }]}
              />
            </View>

            <Pressable
              onPress={submit}
              disabled={busy}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.accent },
                pressed && { opacity: 0.85 },
                busy && { opacity: 0.6 },
              ]}>
              <ThemedText style={styles.btnText}>
                {busy ? '处理中…' : mode === 'login' ? '登录' : '注册'}
              </ThemedText>
            </Pressable>

            <Pressable
              onPress={() => setMode((m) => (m === 'login' ? 'register' : 'login'))}
              hitSlop={12}
              style={styles.switchBtn}>
              <ThemedText type="small" themeColor="textSecondary">
                {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.dividerText}>
              或
            </ThemedText>
            <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
          </View>

          <Pressable
            onPress={guest}
            style={({ pressed }) => [
              styles.guestBtn,
              { borderColor: theme.accent },
              pressed && { opacity: 0.7 },
            ]}>
            <ThemedText type="small" style={{ color: theme.accent }}>
              👀 游客模式（仅查看）
            </ThemedText>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scroll: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.six },
  header: { alignItems: 'center', paddingTop: Spacing.six, paddingBottom: Spacing.five },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  icon: { fontSize: 40 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center' },
  subtitle: { marginTop: Spacing.one, textAlign: 'center' },
  form: { gap: Spacing.two },
  inputWrap: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: 2,
  },
  input: { paddingVertical: 14, fontSize: 16 },
  primaryBtn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: Spacing.one,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  switchBtn: { alignSelf: 'center', paddingVertical: Spacing.two },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.four,
    gap: Spacing.two,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 13 },
  guestBtn: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 14,
    alignItems: 'center',
  },
});
