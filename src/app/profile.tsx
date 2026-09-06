import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import { APP_NAME, APP_VERSION } from '@/data/settings';
import { useFootprint } from '@/data/store';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, isGuest } = useAuth();
  const { myVisits } = useFootprint();

  const visitedCities = new Set(myVisits.map((v) => v.cityId)).size;
  const totalPhotos = myVisits.reduce((s, v) => s + v.images.length, 0);
  const totalAttractions = myVisits.reduce((s, v) => s + v.attractions.length, 0);
  const totalCountries = new Set(myVisits.map((v) => v.country)).size;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => [styles.headBtn, pressed && { opacity: 0.6 }]}>
            <ThemedText style={styles.backText}>‹ 返回</ThemedText>
          </Pressable>
          <ThemedText style={styles.headerTitle}>个人中心</ThemedText>
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={10}
            style={({ pressed }) => [styles.headBtn, pressed && { opacity: 0.6 }]}>
            <ThemedText style={styles.settingsIcon}>⚙️</ThemedText>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}>
          {/* 用户信息 */}
          <View style={styles.profileSection}>
            <View style={[styles.avatar, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText style={styles.avatarText}>
                {isGuest ? '👤' : (user?.username[0] ?? '?').toUpperCase()}
              </ThemedText>
            </View>
            <ThemedText style={styles.username}>
              {isGuest ? '游客' : user?.username ?? '未知'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {isGuest ? '游客模式 · 仅查看' : '已注册用户'}
            </ThemedText>
          </View>

          {/* 足迹统计 */}
          <View style={styles.statsSection}>
            <ThemedText style={[styles.sectionTitle, { color: theme.accentDim }]}>
              足迹统计
            </ThemedText>
            {isGuest ? (
              <View style={[styles.guestTip, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" themeColor="textSecondary">
                  登录后可查看你的足迹统计
                </ThemedText>
              </View>
            ) : (
              <View style={styles.statsGrid}>
                <StatCard label="去过的城市" value={visitedCities} color={theme.visited} />
                <StatCard label="去过的国家" value={totalCountries} color={theme.accent} />
                <StatCard label="景点标注" value={totalAttractions} color={theme.success} />
                <StatCard label="照片数量" value={totalPhotos} color={theme.glow} />
              </View>
            )}
          </View>

          {/* 入口 */}
          <View style={styles.actions}>
            {isGuest && (
              <Pressable
                onPress={() => router.replace('/auth')}
                style={({ pressed }) => [
                  styles.actionBtn,
                  { backgroundColor: theme.accent },
                  pressed && { opacity: 0.85 },
                ]}>
                <ThemedText style={styles.actionTextLight}>注册 / 登录</ThemedText>
              </Pressable>
            )}
          </View>

          <View style={styles.footer}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.footerText}>
              {APP_NAME} · v{APP_VERSION}
            </ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  const theme = useTheme();
  return (
    <View style={[statStyles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText style={[statStyles.value, { color }]}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{label}</ThemedText>
    </View>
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
  headBtn: { width: 60, height: 44, alignItems: 'center', justifyContent: 'center' },
  settingsIcon: { fontSize: 22 },
  backText: { fontSize: 16, fontWeight: '600' },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  scroll: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, paddingBottom: 60 },
  profileSection: { alignItems: 'center', paddingVertical: Spacing.five },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  avatarText: { fontSize: 38 },
  username: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  statsSection: { marginTop: Spacing.two },
  sectionTitle: { fontSize: 14, fontWeight: '600', marginBottom: Spacing.two },
  guestTip: {
    borderRadius: 14,
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  actions: { marginTop: Spacing.five, gap: Spacing.two },
  actionBtn: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  actionTextLight: { color: '#fff', fontSize: 16, fontWeight: '600' },
  footer: { marginTop: Spacing.five, alignItems: 'center' },
  footerText: { textAlign: 'center' },
});

const statStyles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '47%',
    borderRadius: 14,
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  value: { fontSize: 32, fontWeight: '700' },
});
