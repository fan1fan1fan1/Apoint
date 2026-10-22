import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import { type FontScale, useSettings } from '@/data/settings';
import { useTheme } from '@/hooks/use-theme';

const ECHO_ICON = require('@/assets/images/echo-icon.jpg');

const FONT_OPTIONS: { key: FontScale; label: string }[] = [
  { key: 'small', label: '小' },
  { key: 'normal', label: '标准' },
  { key: 'large', label: '大' },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const { user, isGuest, logout } = useAuth();
  const { fontScale, setFontScale } = useSettings();
  const [confirm, setConfirm] = useState<{ title: string; msg: string; onOk: () => void } | null>(null);

  const onLogout = () => {
    setConfirm({
      title: '退出登录',
      msg: '确定退出当前账号吗？',
      onOk: () => { logout(); router.replace('/auth'); },
    });
  };

  const onSwitchAccount = () => {
    setConfirm({
      title: '切换账号',
      msg: '切换账号需要先退出当前账号',
      onOk: () => { logout(); router.replace('/auth'); },
    });
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headBtn}>
            <ThemedText style={styles.backText}>‹ 返回</ThemedText>
          </Pressable>
          <ThemedText style={styles.headerTitle}>设置</ThemedText>
          <View style={styles.headBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 帐号 */}
          <Section title="帐号">
            <View style={styles.card}>
              <Row label="当前账号" value={isGuest ? '游客' : user?.username ?? '未登录'} />
              <Divider />
              {!isGuest ? (
                <>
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
              ) : (
                <Pressable
                  onPress={() => router.replace('/auth')}
                  style={styles.rowPress}>
                  <ThemedText style={{ color: theme.accent }}>注册 / 登录</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                </Pressable>
              )}
            </View>
          </Section>

          {/* 个性化 */}
          <Section title="个性化">
            <View style={styles.card}>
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
            <View style={styles.card}>
              <Pressable onPress={() => router.push('/about')} style={styles.rowPress}>
                <ThemedText>关于</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
              </Pressable>
              <Divider />
              <Pressable onPress={() => router.push('/echo')} style={styles.rowPress}>
                <View style={styles.rowLeft}>
                  <Image source={ECHO_ICON} style={styles.echoIcon} />
                  <ThemedText>Echo · 回声</ThemedText>
                </View>
                <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
              </Pressable>
            </View>
          </Section>
        </ScrollView>
      </SafeAreaView>

      {/* 自定义确认弹窗（兼容 Web 端 Alert 回调失效） */}
      <Modal
        visible={!!confirm}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirm(null)}>
        <Pressable style={styles.overlay} onPress={() => setConfirm(null)}>
          <Pressable style={[styles.dialog, { backgroundColor: theme.backgroundElement }]} onPress={() => { }}>
            <ThemedText style={styles.dialogTitle}>{confirm?.title}</ThemedText>
            <ThemedText style={styles.dialogMsg} themeColor="textSecondary">{confirm?.msg}</ThemedText>
            <View style={[styles.dialogBtns, { borderTopColor: theme.border }]}>
              <Pressable onPress={() => setConfirm(null)} style={styles.dialogBtn}>
                <ThemedText themeColor="textSecondary">取消</ThemedText>
              </Pressable>
              <View style={[styles.dialogDivider, { backgroundColor: theme.border }]} />
              <Pressable
                onPress={() => { confirm?.onOk(); setConfirm(null); }}
                style={styles.dialogBtn}>
                <ThemedText style={{ color: theme.danger, fontWeight: '700' }}>确定</ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  headBtn: { width: 60, paddingVertical: 6, alignItems: 'center' },
  backText: { fontSize: 16, fontWeight: '600' },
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
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  rowPress: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    gap: Spacing.two,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
  },
  echoIcon: {
    width: 30,
    height: 30,
    borderRadius: 7,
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  dialog: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  dialogMsg: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  dialogBtns: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  dialogBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  dialogDivider: { width: 1 },
});
