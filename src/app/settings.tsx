import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import { type FontScale, useSettings } from '@/data/settings';
import { useTheme } from '@/hooks/use-theme';

const FONT_OPTIONS: { key: FontScale; label: string }[] = [
  { key: 'small', label: '小' },
  { key: 'normal', label: '标准' },
  { key: 'large', label: '大' },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const { user, isGuest, logout, changePassword } = useAuth();
  const { fontScale, setFontScale } = useSettings();
  const [confirm, setConfirm] = useState<{
    title: string;
    msg: string;
    onOk: () => void;
    okText?: string;
    danger?: boolean;
  } | null>(null);
  const [credOpen, setCredOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [newPwd2, setNewPwd2] = useState('');
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const onShowCred = () => {
    if (isGuest || !user) {
      setConfirm({
        title: '当前账号',
        msg: '现在是游客模式，没有账号密码。注册或登录后可在这里查看。',
        okText: '去登录',
        danger: false,
        onOk: () => router.replace('/auth'),
      });
      return;
    }
    setCredOpen(true);
  };

  const openPwdDialog = () => {
    setOldPwd('');
    setNewPwd('');
    setNewPwd2('');
    setPwdErr(null);
    setPwdOpen(true);
  };

  const onSubmitPwd = async () => {
    setPwdErr(null);
    if (!oldPwd) { setPwdErr('请输入当前密码'); return; }
    if (newPwd.length < 4) { setPwdErr('新密码至少 4 位'); return; }
    if (newPwd !== newPwd2) { setPwdErr('两次输入的新密码不一致'); return; }
    const res = await changePassword(oldPwd, newPwd);
    if (!res.ok) { setPwdErr(res.error ?? '修改失败'); return; }
    setPwdOpen(false);
    setConfirm({
      title: '修改成功',
      msg: '密码已更新，下次登录请使用新密码。',
      okText: '知道了',
      danger: false,
      onOk: () => {},
    });
  };

  const onShowKeepInfo = () => {
    setConfirm({
      title: '本机记录保留',
      msg: '账号和足迹都保存在这台手机上。卸载重装后，只要手机系统备份处于开启状态，重装时会自动恢复账号与数据，不用重新登录。',
      okText: '知道了',
      danger: false,
      onOk: () => {},
    });
  };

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
              <Pressable onPress={onShowCred} style={styles.rowPress}>
                <ThemedText>当前账号</ThemedText>
                <View style={styles.rowRight}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {isGuest ? '游客' : user?.username ?? '未登录'}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                </View>
              </Pressable>
              <Divider />
              {!isGuest ? (
                <>
                  <Pressable onPress={openPwdDialog} style={styles.rowPress}>
                    <ThemedText>修改密码</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                  </Pressable>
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
              ) : (
                <Pressable
                  onPress={() => router.replace('/auth')}
                  style={styles.rowPress}>
                  <ThemedText style={{ color: theme.accent }}>注册 / 登录</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
                </Pressable>
              )}
              <Divider />
              <Pressable onPress={onShowKeepInfo} style={styles.rowPress}>
                <ThemedText>本机记录保留</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">重装免登录 ›</ThemedText>
              </Pressable>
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
          <Section title="通用">
            <View style={styles.card}>
              <Pressable onPress={() => router.push('/about')} style={styles.rowPress}>
                <ThemedText>关于</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
              </Pressable>
              <Divider />
              <Pressable onPress={() => router.push('/offline-map')} style={styles.rowPress}>
                <ThemedText>下载本地地图</ThemedText>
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
                <ThemedText
                  style={{
                    color: confirm?.danger === false ? theme.accent : theme.danger,
                    fontWeight: '700',
                  }}>
                  {confirm?.okText ?? '确定'}
                </ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 查看账号密码 */}
      <Modal visible={credOpen} transparent animationType="fade" onRequestClose={() => setCredOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setCredOpen(false)}>
          <Pressable style={[styles.dialog, { backgroundColor: theme.backgroundElement }]} onPress={() => {}}>
            <ThemedText style={styles.dialogTitle}>账号信息</ThemedText>
            <View style={styles.credRow}>
              <ThemedText type="small" themeColor="textSecondary">账号</ThemedText>
              <ThemedText style={styles.credValue}>{user?.username ?? ''}</ThemedText>
            </View>
            <View style={styles.credRow}>
              <ThemedText type="small" themeColor="textSecondary">密码</ThemedText>
              <ThemedText style={styles.credValue}>{user?.password ?? ''}</ThemedText>
            </View>
            <View style={[styles.dialogBtns, { borderTopColor: theme.border }]}>
              <Pressable onPress={() => setCredOpen(false)} style={styles.dialogBtn}>
                <ThemedText style={{ color: theme.accent, fontWeight: '700' }}>关闭</ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 修改密码 */}
      <Modal visible={pwdOpen} transparent animationType="fade" onRequestClose={() => setPwdOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setPwdOpen(false)}>
          <Pressable style={[styles.dialog, { backgroundColor: theme.backgroundElement }]} onPress={() => {}}>
            <ThemedText style={styles.dialogTitle}>修改密码</ThemedText>
            <View style={styles.pwdForm}>
              <TextInput
                value={oldPwd}
                onChangeText={setOldPwd}
                placeholder="当前密码"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry
                style={[styles.pwdInput, { color: theme.text, borderColor: theme.border }]}
              />
              <TextInput
                value={newPwd}
                onChangeText={setNewPwd}
                placeholder="新密码（至少 4 位）"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry
                style={[styles.pwdInput, { color: theme.text, borderColor: theme.border }]}
              />
              <TextInput
                value={newPwd2}
                onChangeText={setNewPwd2}
                placeholder="再次输入新密码"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry
                style={[styles.pwdInput, { color: theme.text, borderColor: theme.border }]}
              />
              {pwdErr && (
                <ThemedText type="small" style={{ color: theme.danger }}>{pwdErr}</ThemedText>
              )}
            </View>
            <View style={[styles.dialogBtns, { borderTopColor: theme.border }]}>
              <Pressable onPress={() => setPwdOpen(false)} style={styles.dialogBtn}>
                <ThemedText themeColor="textSecondary">取消</ThemedText>
              </Pressable>
              <View style={[styles.dialogDivider, { backgroundColor: theme.border }]} />
              <Pressable onPress={onSubmitPwd} style={styles.dialogBtn}>
                <ThemedText style={{ color: theme.accent, fontWeight: '700' }}>确定</ThemedText>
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
  divider: { height: 1, marginLeft: Spacing.three },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2 },
  credRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    marginTop: Spacing.two,
  },
  credValue: { fontSize: 15, fontWeight: '600' },
  pwdForm: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  pwdInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 15,
  },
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
