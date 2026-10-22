import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const FAQS: { q: string; a: string }[] = [
  {
    q: '我的足迹数据保存在哪里？',
    a: '所有足迹、愿望清单和账号信息都只保存在本机，不会上传到任何服务器。卸载应用或清除应用数据会导致数据丢失。',
  },
  {
    q: '游客模式和注册账号有什么区别？',
    a: '游客可以浏览地图和已存在的足迹，但不能点亮城市、添加愿望清单。注册登录后，足迹会按账号分别保存，不同账号之间互不影响。',
  },
  {
    q: '地图上的颜色和小圆点分别代表什么？',
    a: '金色、蓝色、紫色、青色分别对应旅行、居住、出差、途经四种类型。途经城市只显示一个小圆点，不点亮整块区域。',
  },
  {
    q: '如何记录一次旅行？',
    a: '在地图上点击城市，选择「点亮」或「详情」。在详情页可以填写日期、类型、标签、花费、同行人、旅途笔记，以及上传照片和添加景点。',
  },
  {
    q: '地图加载慢或显示空白怎么办？',
    a: '地图底图和行政区边界需要联网获取，网络较慢时请稍等片刻再操作。切换到 Wi-Fi 或移动网络后重新进入地图通常可以恢复。',
  },
  {
    q: '换了手机或重装应用，数据还在吗？',
    a: '目前数据仅保存在本机，暂不支持云同步和导出。更换设备或重装前请注意备份，后续版本会补充备份能力。',
  },
  {
    q: '定位不准怎么办？',
    a: '请确认系统已开启位置信息，并允许应用使用定位权限。在室内或偏远地区，定位可能有偏差，可重新点击定位按钮刷新。',
  },
];

export default function FaqScreen() {
  const theme = useTheme();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headBtn}>
            <ThemedText style={styles.backText}>‹ 返回</ThemedText>
          </Pressable>
          <ThemedText style={styles.headerTitle}>常见问题</ThemedText>
          <View style={styles.headBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            {FAQS.map((item, idx) => {
              const open = openIndex === idx;
              return (
                <View key={item.q}>
                  {idx > 0 && <View style={[styles.divider, { backgroundColor: theme.border }]} />}
                  <Pressable
                    onPress={() => setOpenIndex(open ? null : idx)}
                    style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
                    <ThemedText style={styles.question}>{item.q}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {open ? '−' : '+'}
                    </ThemedText>
                  </Pressable>
                  {open && (
                    <ThemedText type="small" style={styles.answer}>
                      {item.a}
                    </ThemedText>
                  )}
                </View>
              );
            })}
          </View>

          <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
            还有其他问题？可在「关于 → 反馈」中复制作者邮箱联系我们。
          </ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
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
  scroll: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.four, paddingBottom: 60 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    gap: Spacing.two,
  },
  question: { fontSize: 15, fontWeight: '600', flex: 1 },
  answer: {
    paddingHorizontal: Spacing.three,
    paddingBottom: 14,
    lineHeight: 21,
  },
  divider: { height: 1, marginLeft: Spacing.three },
  footer: {
    marginTop: Spacing.four,
    paddingHorizontal: Spacing.two,
    textAlign: 'center',
    lineHeight: 20,
  },
});
