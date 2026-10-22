import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import { useFootprint } from '@/data/store';
import { VISIT_TYPE_COLOR, VISIT_TYPE_LABEL } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

export default function TimelineScreen() {
  const theme = useTheme();
  const { isGuest } = useAuth();
  const { myVisits, allVisits } = useFootprint();
  const visits = isGuest ? allVisits : myVisits;

  // 按日期倒序分组
  const groups = useMemo(() => {
    const map = new Map<string, typeof visits>();
    for (const v of visits) {
      const key = v.date || '未记录日期';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(v);
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [visits]);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headBtn}>
            <ThemedText style={styles.backText}>‹ 返回</ThemedText>
          </Pressable>
          <ThemedText style={styles.headerTitle}>旅行时间线</ThemedText>
          <View style={styles.headBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {groups.length === 0 ? (
            <View style={styles.empty}>
              <ThemedText themeColor="textSecondary">还没有足迹记录</ThemedText>
            </View>
          ) : (
            groups.map(([date, items]) => (
              <View key={date} style={styles.group}>
                <View style={styles.dateHead}>
                  <View style={[styles.dot, { backgroundColor: theme.accent }]} />
                  <ThemedText style={styles.dateText}>{date}</ThemedText>
                </View>
                {items.map((v) => {
                  const color = VISIT_TYPE_COLOR[v.type ?? 'travel'];
                  return (
                    <Pressable
                      key={v.id}
                      onPress={() => router.push({ pathname: '/visit/[id]', params: { id: v.id } })}
                      style={({ pressed }) => [
                        styles.card,
                        { borderLeftColor: color },
                        pressed && { opacity: 0.7 },
                      ]}>
                      <View style={styles.cardHead}>
                        <ThemedText style={styles.cityName}>{v.cityName}</ThemedText>
                        <View style={[styles.typeTag, { backgroundColor: color }]}>
                          <ThemedText type="small" style={{ color: '#fff' }}>
                            {VISIT_TYPE_LABEL[v.type ?? 'travel']}
                          </ThemedText>
                        </View>
                      </View>
                      <ThemedText type="small" themeColor="textSecondary">
                        {v.province ? `${v.province} · ` : ''}{v.country}
                        {v.cost != null ? ` · ¥${v.cost}` : ''}
                      </ThemedText>
                      {v.tags.length > 0 && (
                        <View style={styles.tagRow}>
                          {v.tags.slice(0, 4).map((t) => (
                            <View key={t} style={[styles.tag, { backgroundColor: theme.backgroundElement }]}>
                              <ThemedText type="small" themeColor="textSecondary">{t}</ThemedText>
                            </View>
                          ))}
                        </View>
                      )}
                      {v.notes ? (
                        <ThemedText type="small" style={styles.notes} numberOfLines={2}>
                          {v.notes}
                        </ThemedText>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}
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
  scroll: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, paddingBottom: 60 },
  empty: { alignItems: 'center', paddingVertical: Spacing.six },
  group: { marginBottom: Spacing.four },
  dateHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dateText: { fontSize: 15, fontWeight: '600' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderLeftWidth: 4,
    padding: Spacing.three,
    marginBottom: Spacing.two,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cityName: { fontSize: 17, fontWeight: '700' },
  typeTag: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  notes: { marginTop: 8, color: '#475569', lineHeight: 20 },
});
