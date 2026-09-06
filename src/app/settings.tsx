import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import {
  APP_NAME,
  APP_VERSION,
  type FontScale,
  useSettings,
} from '@/data/settings';
import { useTheme } from '@/hooks/use-theme';

const FONT_OPTIONS: { key: FontScale; label: string }[] = [
  { key: 'small', label: '小' },
  { key: 'normal', label: '标准' },
  { key: 'large', label: '大' },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const { user, isGuest, logout } = useAuth();
  const { fontScale, setFontScale } = useSettings();

  const onLogout = () => {
    Alert.alert('退出登录', '确定退出当前账号吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出',
        style: 'destructive',
        onPress: () => {
          logout();
          router.replace('/auth');
        },
      },
    ]);
  };

  const onSwitchAccount = () => {
    Alert.alert('切换账号', '切换账号需要先退出当前账号', [
      { text: '取消', style: 'cancel' },
      {
        text: '退出并切换',
        style: 'destructive',
        onPress: () => {
          logout();
          router.replace('/auth');
        },
      },
    ]);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headBtn}>
            <ThemedText type="small" themeColor="textSecondary">‹ 返回</ThemedText>
          </Pressable>
          <ThemedText style={styles.headerTitle}>设置</ThemedText>
          <View style={styles.headBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 帐号 */}
          <Section title="帐号">
            <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <Row label="当前账号" value={isGuest ? '游客' : user?.username ?? '未登录'} />
              {!isGuest && (
                <>
                  <Divider />
                  <Pressable onPress={onSwitchAccount} style={styles.rowPress}>
                    <ThemedText>切换账号</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                  </Pressable>
                  <Divider />
                  <Pressable onPress={onLogout} style={styles.rowPress}>
                    <ThemedText style={{ color: theme.danger }}>退出登录</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                  </Pressable>
                </>
              )}
              {isGuest && (
                <>
                  <Divider />
                  <Pressable
                    onPress={() => router.replace('/auth')}
                    style={styles.rowPress}>
                    <ThemedText style={{ color: theme.accent }}>注册 / 登录</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                  </Pressable>
                </>
              )}
            </View>
          </Section>

          {/* 个性化 */}
          <Section title="个性化">
            <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <View style={styles.rowPress}>
                <ThemedText>字体大小</ThemedText>
                <View style={styles.segment}>
                  {FONT_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => setFontScale(opt.key)}
                      style={[
                        styles.segmentItem,
                        fontScale === opt.key && { backgroundColor: theme.accent },
                      ]}>
                      <ThemedText
                        type="small"
                        style={fontScale === opt.key ? { color: '#fff', fontWeight: '700' } : undefined}
                        themeColor={fontScale === opt.key ? undefined : 'textSecondary'}>
                        {opt.label}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          </Section>

          {/* 关于 */}
          <Section title="关于">
            <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <Row label="应用名称" value={APP_NAME} />
              <Divider />
              <Row label="版本" value={`v${APP_VERSION}`} />
              <Divider />
              <Row label="作者" value="2282090729@qq.com" />
            </View>
          </Section>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
      {children}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.rowPress}>
      <ThemedText>{label}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{value}</ThemedText>
    </View>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
  },
  headBtn: { width: 60, paddingVertical: 6 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  scroll: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, paddingBottom: 60 },
  section: { marginBottom: Spacing.four },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: Spacing.two,
    marginLeft: Spacing.one,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  rowPress: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    gap: Spacing.two,
  },
  divider: { height: 1, marginLeft: Spacing.three },
  segment: {
    flexDirection: 'row',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  segmentItem: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
