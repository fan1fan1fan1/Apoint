import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { APP_NAME, APP_VERSION } from '@/data/settings';
import { useTheme } from '@/hooks/use-theme';

const APP_ICON = require('@/assets/images/app-icon.jpg');
const AUTHOR_EMAIL = '2282090729@qq.com';

export default function AboutScreen() {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const onFeedback = async () => {
    try {
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(AUTHOR_EMAIL);
      } else {
        const ta = document.createElement('textarea');
        ta.value = AUTHOR_EMAIL;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      showToast('复制失败，请手动复制邮箱：' + AUTHOR_EMAIL);
    }
  };

  const onCheckUpdate = () => {
    showToast('当前已是最高版本 v' + APP_VERSION);
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <ThemedText style={styles.backText}>‹ 返回</ThemedText>
        </Pressable>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Image source={APP_ICON} style={styles.icon} />
            <ThemedText style={styles.appName}>{APP_NAME}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.versionText}>
              v{APP_VERSION}
            </ThemedText>
          </View>

          <View style={[styles.longDivider, { backgroundColor: theme.border }]} />

          <View style={styles.card}>
            <Pressable onPress={() => router.push('/faq')} style={styles.rowPress}>
              <ThemedText>常见问题</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
            </Pressable>
            <Divider />
            <Pressable onPress={onCheckUpdate} style={styles.rowPress}>
              <ThemedText>检查更新</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
            </Pressable>
            <Divider />
            <Pressable onPress={onFeedback} style={styles.rowPress}>
              <ThemedText>反馈</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {copied ? '✓ 已复制邮箱' : '复制邮箱 ›'}
              </ThemedText>
            </Pressable>
            <Divider />
            <InfoRow label="作者" value={AUTHOR_EMAIL} />
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* 底部白色提示弹窗 */}
      {toast && (
        <View style={styles.toastWrap} pointerEvents="none">
          <View style={[styles.toast, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={styles.toastText}>{toast}</ThemedText>
          </View>
        </View>
      )}
    </ThemedView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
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
  backBtn: {
    alignSelf: 'flex-start',
    marginHorizontal: Spacing.three,
    marginVertical: Spacing.two,
    paddingVertical: 6,
  },
  backText: { fontSize: 16, fontWeight: '600' },
  scroll: { paddingBottom: 60 },
  hero: {
    alignItems: 'center',
    paddingTop: Spacing.five,
    paddingBottom: Spacing.five,
  },
  icon: {
    width: 110,
    height: 110,
    borderRadius: 24,
  },
  appName: {
    fontSize: 26,
    fontWeight: '600',
    marginTop: Spacing.four,
  },
  versionText: {
    marginTop: Spacing.one,
    fontSize: 13,
  },
  longDivider: {
    height: 1,
    marginHorizontal: Spacing.four,
  },
  card: {
    marginHorizontal: Spacing.three,
    marginTop: Spacing.four,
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
  toastWrap: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 40,
  },
  toast: {
    paddingHorizontal: Spacing.four,
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
    maxWidth: '80%',
  },
  toastText: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
