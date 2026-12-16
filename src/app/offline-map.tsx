import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { CITIES } from '@/data/cities';
import {
  CHINA_BBOX,
  OFFLINE_PRESETS,
  clearOfflineMap,
  countTiles,
  downloadOfflineMap,
  formatBytes,
  getLastViewport,
  getOfflineConfig,
  isOfflineSupported,
  type OfflineMapConfig,
  type OfflinePreset,
  type OfflineProgress,
} from '@/data/offline-map';
import { useFootprint } from '@/data/store';
import { useTheme } from '@/hooks/use-theme';

const PHASE_LABEL: Record<OfflineProgress['phase'], string> = {
  tiles: '下载底图瓦片',
  leaflet: '缓存地图组件',
  boundaries: '下载行政区边界',
  done: '已完成',
};

export default function OfflineMapScreen() {
  const theme = useTheme();
  const { visits } = useFootprint();
  const supported = isOfflineSupported();

  const [preset, setPreset] = useState<OfflinePreset>('overview');
  const [boundaries, setBoundaries] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<OfflineProgress | null>(null);
  const [config, setConfig] = useState<OfflineMapConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askClear, setAskClear] = useState(false);

  useEffect(() => {
    getOfflineConfig().then(setConfig);
  }, []);

  const plan = useMemo(() => {
    if (preset === 'viewport') {
      const vp = getLastViewport();
      if (!vp) {
        return { bbox: CHINA_BBOX, zmin: 4, zmax: 6, count: countTiles(CHINA_BBOX, 4, 6), fallback: true };
      }
      const z0 = Math.max(3, Math.round(vp.zoom) - 1);
      const z1 = Math.min(16, Math.round(vp.zoom) + 1);
      const bbox = vp.bbox;
      return { bbox, zmin: z0, zmax: z1, count: countTiles(bbox, z0, z1), fallback: false };
    }
    const p = OFFLINE_PRESETS.find((x) => x.key === preset) ?? OFFLINE_PRESETS[0];
    return {
      bbox: CHINA_BBOX,
      zmin: p.zmin,
      zmax: p.zmax,
      count: countTiles(CHINA_BBOX, p.zmin, p.zmax),
      fallback: false,
    };
  }, [preset]);

  const estimateMB = ((plan.count * 18) / 1024).toFixed(0);

  const cityAdcodes = useMemo(() => {
    const byId = new Map(CITIES.map((c) => [c.id, c.adcode]));
    return Array.from(
      new Set(visits.map((v) => byId.get(v.cityId)).filter((a): a is number => typeof a === 'number')),
    );
  }, [visits]);

  const onStart = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    setProgress({ phase: 'tiles', done: 0, total: plan.count });
    try {
      const cfg = await downloadOfflineMap(
        {
          preset,
          bbox: plan.bbox,
          zmin: plan.zmin,
          zmax: plan.zmax,
          boundaries,
          cityAdcodes,
        },
        setProgress,
      );
      setConfig(cfg);
    } catch (e) {
      setError(e instanceof Error ? e.message : '下载失败，请检查网络后重试');
    } finally {
      setBusy(false);
    }
  };

  const onClear = async () => {
    setAskClear(false);
    await clearOfflineMap();
    setConfig(null);
    setProgress(null);
  };

  const percent = progress && progress.total > 0
    ? Math.min(100, Math.round((progress.done / progress.total) * 100))
    : 0;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.headBtn}>
            <ThemedText style={styles.backText}>‹ 返回</ThemedText>
          </Pressable>
          <ThemedText style={styles.headerTitle}>下载本地地图</ThemedText>
          <View style={styles.headBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.intro}>
            缓存后即使没有网络，也能打开地图查看已点亮的地方。下载会占用手机存储，可随时清除。
          </ThemedText>

          {!supported && (
            <View style={[styles.notice, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="textSecondary">
                网页预览不支持本地缓存，请在手机上使用此功能。
              </ThemedText>
            </View>
          )}

          <ThemedText style={styles.sectionTitle}>缓存范围</ThemedText>
          <View style={styles.card}>
            {OFFLINE_PRESETS.map((p, idx) => {
              const active = preset === p.key;
              return (
                <View key={p.key}>
                  {idx > 0 && <View style={[styles.divider, { backgroundColor: theme.border }]} />}
                  <Pressable
                    onPress={() => !busy && setPreset(p.key)}
                    style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
                    <View style={[styles.radio, { borderColor: active ? theme.accent : theme.border }]}>
                      {active && <View style={[styles.radioDot, { backgroundColor: theme.accent }]} />}
                    </View>
                    <View style={styles.rowText}>
                      <ThemedText style={styles.rowLabel}>{p.label}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">{p.desc}</ThemedText>
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={[styles.card, styles.estimateCard]}>
            <View style={styles.row}>
              <ThemedText type="small" themeColor="textSecondary">预计</ThemedText>
              <ThemedText type="small">
                {plan.count} 张瓦片 约 {estimateMB} MB
                {preset === 'viewport' && plan.fallback ? '（未读到当前视野，按全国概览计算）' : ''}
              </ThemedText>
            </View>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <Pressable
              onPress={() => !busy && setBoundaries((v) => !v)}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
              <View style={styles.rowText}>
                <ThemedText style={styles.rowLabel}>同时缓存省界与城市边界</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  离线时也能看到行政区划和点亮范围，体积会增加几十 MB
                </ThemedText>
              </View>
              <View style={[styles.switch, { backgroundColor: boundaries ? theme.accent : theme.border }]}>
                <View style={[styles.knob, boundaries && styles.knobOn]} />
              </View>
            </Pressable>
          </View>

          {busy ? (
            <View style={styles.progressWrap}>
              <View style={[styles.progressTrack, { backgroundColor: theme.backgroundElement }]}>
                <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: theme.accent }]} />
              </View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.progressText}>
                {progress ? `${PHASE_LABEL[progress.phase]} ${progress.done}/${progress.total}（${percent}%）` : '准备中…'}
              </ThemedText>
            </View>
          ) : (
            <Pressable
              onPress={onStart}
              disabled={!supported}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: supported ? theme.accent : theme.border },
                pressed && { opacity: 0.85 },
              ]}>
              <ThemedText style={[styles.primaryBtnText, !supported && { color: theme.textSecondary }]}>
                {config ? '重新下载 / 更新缓存' : '开始下载'}
              </ThemedText>
            </Pressable>
          )}

          {error && (
            <ThemedText type="small" style={[styles.error, { color: theme.danger }]}>{error}</ThemedText>
          )}

          {config && (
            <>
              <ThemedText style={styles.sectionTitle}>已缓存</ThemedText>
              <View style={styles.card}>
                <View style={styles.row}>
                  <ThemedText type="small" themeColor="textSecondary">瓦片数量</ThemedText>
                  <ThemedText type="small">{config.tileCount} 张</ThemedText>
                </View>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <View style={styles.row}>
                  <ThemedText type="small" themeColor="textSecondary">占用空间</ThemedText>
                  <ThemedText type="small">约 {formatBytes(config.bytes)}</ThemedText>
                </View>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <View style={styles.row}>
                  <ThemedText type="small" themeColor="textSecondary">缓存的边界</ThemedText>
                  <ThemedText type="small">{config.boundaries ? '已包含' : '未包含'}</ThemedText>
                </View>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <View style={styles.row}>
                  <ThemedText type="small" themeColor="textSecondary">下载时间</ThemedText>
                  <ThemedText type="small">
                    {new Date(config.createdAt).toLocaleString()}
                  </ThemedText>
                </View>
              </View>

              <Pressable
                onPress={() => setAskClear(true)}
                style={({ pressed }) => [styles.clearBtn, { borderColor: theme.danger }, pressed && { opacity: 0.7 }]}>
                <ThemedText style={{ color: theme.danger }}>清除本地地图缓存</ThemedText>
              </Pressable>
            </>
          )}

          <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
            提示：下载过程中请不要退出本页面；没缓存的区域在没有网络时仍会显示空白，联网后自动加载。
          </ThemedText>
        </ScrollView>
      </SafeAreaView>

      <Modal visible={askClear} transparent animationType="fade" onRequestClose={() => setAskClear(false)}>
        <Pressable style={styles.overlay} onPress={() => setAskClear(false)}>
          <Pressable style={[styles.dialog, { backgroundColor: theme.backgroundElement }]} onPress={() => {}}>
            <ThemedText style={styles.dialogTitle}>清除本地地图</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.dialogMsg}>
              将删除已下载的地图瓦片和边界数据，没网时地图将无法显示。
            </ThemedText>
            <View style={[styles.dialogBtns, { borderTopColor: theme.border }]}>
              <Pressable onPress={() => setAskClear(false)} style={styles.dialogBtn}>
                <ThemedText themeColor="textSecondary">取消</ThemedText>
              </Pressable>
              <View style={[styles.dialogDivider, { backgroundColor: theme.border }]} />
              <Pressable onPress={onClear} style={styles.dialogBtn}>
                <ThemedText style={{ color: theme.danger, fontWeight: '700' }}>清除</ThemedText>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  scroll: { padding: Spacing.three, paddingBottom: 60 },
  intro: { lineHeight: 20, marginBottom: Spacing.three },
  notice: { borderRadius: 12, padding: Spacing.three, marginBottom: Spacing.three },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: Spacing.two, marginBottom: Spacing.two },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: Spacing.three,
  },
  estimateCard: { marginTop: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  divider: { height: 1, marginLeft: Spacing.three },
  switch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: 'center',
  },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  knobOn: { alignSelf: 'flex-end' },
  progressWrap: { marginBottom: Spacing.three },
  progressTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: 10, borderRadius: 5 },
  progressText: { marginTop: Spacing.two, textAlign: 'center' },
  primaryBtn: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  error: { textAlign: 'center', marginTop: Spacing.two },
  clearBtn: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.two,
  },
  footer: { marginTop: Spacing.four, lineHeight: 19 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  dialog: { width: '100%', maxWidth: 340, borderRadius: 16, overflow: 'hidden' },
  dialogTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center', marginTop: Spacing.four },
  dialogMsg: { textAlign: 'center', marginTop: Spacing.two, marginHorizontal: Spacing.four, lineHeight: 20 },
  dialogBtns: {
    flexDirection: 'row',
    marginTop: Spacing.four,
    borderTopWidth: 1,
  },
  dialogBtn: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  dialogDivider: { width: 1 },
});
