import { router } from 'expo-router';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ECHO_ICON = require('@/assets/images/echo-icon.jpg');
const ECHO_INTRO_IMAGE = require('@/assets/images/echo-intro.png');

// Echo 深链协议与下载链接（待 Echo 端提供后填入）
const ECHO_SCHEME = 'echo://';
const ECHO_DOWNLOAD_URL = '';

const ECHO_INTRO =
  '一个人的自言自语，也可以被认真收藏。随时录下，随时翻看，让每一天都有回声。回头看时，声音还在，那一刻的心情也还在。';

export default function EchoScreen() {
  const theme = useTheme();

  const onOpenOrDownload = async () => {
    let installed = false;
    try {
      installed = await Linking.canOpenURL(ECHO_SCHEME);
      if (installed) {
        await Linking.openURL(ECHO_SCHEME);
        return;
      }
    } catch {
      // 检测失败则按未安装处理
    }
    if (ECHO_DOWNLOAD_URL) {
      Linking.openURL(ECHO_DOWNLOAD_URL).catch(() => { });
    } else {
      Alert.alert('Echo · 回声', '下载链接暂未开放，敬请期待');
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <ThemedText style={styles.backText}>‹ 返回</ThemedText>
        </Pressable>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Image source={ECHO_ICON} style={styles.icon} />
            <ThemedText style={styles.appName}>Echo · 回声</ThemedText>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          <Pressable
            onPress={onOpenOrDownload}
            style={[styles.actionBtn, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={styles.actionText}>⬇ 打开 / 下载</ThemedText>
          </Pressable>

          <ThemedText style={styles.sectionLabel}>介绍</ThemedText>
          <ThemedText style={styles.intro}>{ECHO_INTRO}</ThemedText>

          <Image source={ECHO_INTRO_IMAGE} style={styles.screenshot} resizeMode="contain" />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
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
  scroll: {
    paddingBottom: 60,
  },
  hero: {
    alignItems: 'center',
    paddingTop: Spacing.five,
    paddingBottom: Spacing.five,
  },
  icon: {
    width: 116,
    height: 116,
    borderRadius: 26,
  },
  appName: {
    fontSize: 28,
    fontWeight: '600',
    marginTop: Spacing.four,
  },
  divider: {
    height: 1,
  },
  actionBtn: {
    alignSelf: 'center',
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: Spacing.six,
    marginTop: Spacing.four,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 13,
    color: '#64748B',
    marginTop: Spacing.five,
    marginHorizontal: Spacing.three,
  },
  intro: {
    fontSize: 16,
    lineHeight: 26,
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
  },
  screenshot: {
    width: '100%',
    height: 420,
    marginTop: Spacing.four,
  },
});
