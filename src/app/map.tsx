import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MapView, type MapViewHandle } from '@/components/map-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { searchCities } from '@/data/cities';
import { useAuth } from '@/data/auth';
import { useFootprint } from '@/data/store';
import { useTheme } from '@/hooks/use-theme';
import type { City } from '@/data/types';
// 本地原生模块：直接走 Android LocationManager，不依赖 Google Play 服务
import { getCurrentPositionLite } from '../../modules/location-lite/src';

function todayStr() {
  const d = new Date();
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 给可能一直挂起的原生定位调用加超时，避免点了按钮没有任何反应 */
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export default function MapScreen() {
  const theme = useTheme();
  const { isGuest } = useAuth();
  const { allVisits, myVisits, createVisit, deleteVisit, addWish, removeWish, myWishes } = useFootprint();
  const mapRef = useRef<MapViewHandle>(null);
  /** 上次定位到的坐标，再次点定位可立即跳回 */
  const lastPos = useRef<{ lat: number; lng: number } | null>(null);
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [region, setRegion] = useState('正在定位地区…');
  const [selected, setSelected] = useState<City | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [onlyVisited, setOnlyVisited] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [lowAccuracy, setLowAccuracy] = useState(false);
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  const visits = isGuest ? allVisits : myVisits;
  // 标签筛选
  const filteredVisits = tagFilter ? visits.filter((v) => v.tags.includes(tagFilter)) : visits;
  const allTags = Array.from(new Set(visits.flatMap((v) => v.tags))).sort();
  const visitedCount = new Set(filteredVisits.map((v) => v.cityId)).size;

  const findVisit = (cityId: string) => visits.find((v) => v.cityId === cityId);
  const findWish = (cityId: string) => myWishes.find((w) => w.cityId === cityId);
  const selVisit = selected ? findVisit(selected.id) : undefined;
  const selWish = selected ? findWish(selected.id) : undefined;
  const isLit = !!selVisit;
  const isWished = !!selWish;

  const toggleWish = (city: City) => {
    if (isGuest) {
      Alert.alert('游客模式', '注册或登录后可添加愿望清单');
      return;
    }
    const existing = findWish(city.id);
    if (existing) {
      removeWish(existing.id);
    } else {
      addWish({
        cityId: city.id,
        cityName: city.name,
        country: city.country,
        province: city.province,
        lat: city.lat,
        lng: city.lng,
      });
    }
  };

  // 点城市点：只显示地区信息 + 点亮状态
  const onCityTap = (city: City) => {
    setToolsOpen(false);
    setSelected(city);
  };

  const closeSelection = () => {
    setSelected(null);
    mapRef.current?.clearSelect();
  };

  const onSearchSelect = (city: City) => {
    setSearch('');
    setSearchFocused(false);
    setToolsOpen(false);
    mapRef.current?.flyTo(city.lat, city.lng, 11);
    setSelected(city);
  };

  const onLocate = async () => {
    setToolsOpen(false);
    // 低精度模式下地图最大只到 7 级（再深一级瓦片就会出现县/区地名），跳转缩放要跟着变
    const targetZoom = lowAccuracy ? 7 : 15;

    // 落点 + 地图跳转绑在一起，保证有坐标就一定飞过去
    const showAt = (lat: number, lng: number) => {
      lastPos.current = { lat, lng };
      mapRef.current?.setUserLocation(lat, lng);
      mapRef.current?.flyTo(lat, lng, targetZoom);
    };

    // 已经定位过：立刻跳回上次位置，先给出反应
    if (lastPos.current) {
      mapRef.current?.flyTo(lastPos.current.lat, lastPos.current.lng, targetZoom);
    }

    setLocating(true);
    setRegion('正在获取当前位置…');
    try {
      const perm = await withTimeout(Location.requestForegroundPermissionsAsync(), 15000, null);
      if (!perm || perm.status !== 'granted') {
        Alert.alert('无法定位', '请在系统设置中允许定位权限');
        return;
      }

      // 权限一到手，先用系统缓存的上次位置把地图转过去，不等 GPS 搜星
      const cached = await withTimeout(
        Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 }).catch(() => null),
        3000,
        null,
      );
      if (cached) {
        showAt(cached.coords.latitude, cached.coords.longitude);
      }

      const servicesOn = await withTimeout(Location.hasServicesEnabledAsync().catch(() => true), 3000, true);
      if (!servicesOn) {
        Alert.alert('无法定位', '手机系统的"位置信息"未开启，请在下拉控制中心打开定位');
        return;
      }

      // 请求开启高精度定位：部分机型这个系统弹窗不会回调，最多等 3 秒就继续
      if (Platform.OS === 'android') {
        await withTimeout(Location.enableNetworkProviderAsync().catch(() => {}), 3000, undefined);
      }

      // 优先用系统 LocationManager（不依赖 Google Play 服务，国行无 GMS 机型也能定位）
      setRegion('正在定位…');
      const lite = await getCurrentPositionLite(45000);
      let fix: { lat: number; lng: number } | null = lite
        ? { lat: lite.latitude, lng: lite.longitude }
        : null;

      // 系统没给位置，再用 expo-location 持续监听兜底
      let watchError: string | null = null;
      if (!fix) {
        const pos = await new Promise<Location.LocationObject | null>((resolve) => {
          let done = false;
          let sub: Location.LocationSubscription | null = null;
          let timer: ReturnType<typeof setTimeout> | undefined;
          let poll: ReturnType<typeof setInterval> | undefined;

          const finish = (value: Location.LocationObject | null) => {
            if (done) return;
            done = true;
            if (timer) clearTimeout(timer);
            if (poll) clearInterval(poll);
            sub?.remove();
            resolve(value);
          };

          timer = setTimeout(() => finish(null), 20000);

          // 同时盯着系统缓存位置：别的 App 刚定位过就能马上拿到
          poll = setInterval(async () => {
            const last = await Location.getLastKnownPositionAsync().catch(() => null);
            if (last) finish(last);
          }, 3000);

          Location.watchPositionAsync(
            { accuracy: Location.Accuracy.High, distanceInterval: 0, timeInterval: 1000 },
            (loc) => finish(loc),
          )
            .then((s) => {
              if (done) s.remove();
              else sub = s;
            })
            .catch((e) => {
              watchError = e instanceof Error ? e.message : String(e);
              finish(null);
            });
        });
        if (pos) fix = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }

      if (fix) {
        showAt(fix.lat, fix.lng);
      } else if (!lastPos.current) {
        Alert.alert(
          '定位失败',
          watchError
            ? `系统定位服务没有返回结果：${watchError}`
            : '系统没有返回位置。请确认系统的"位置信息"已打开、定位权限允许"精确位置"，然后到窗边或室外再试一次。',
        );
      }
    } catch (e) {
      // 显示真实错误，便于排查（超时 / 无可用定位源等）
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert('定位失败', msg ? `${msg}` : '请检查定位服务是否开启');
    } finally {
      setLocating(false);
    }
  };

  const toggleOnlyVisited = () => {
    setToolsOpen(false);
    setOnlyVisited((v) => !v);
  };

  // 显示精度：默认 / 低精度（最低只显示到城市）
  const toggleAccuracy = () => {
    setToolsOpen(false);
    setLowAccuracy((v) => !v);
  };

  // 鼠标选择模式：点哪哪变蓝框，无其他互动
  const toggleSelectMode = () => {
    const next = !selectMode;
    setToolsOpen(false);
    setSelectMode(next);
    setSelected(null);
    mapRef.current?.setSelectMode(next);
  };

  // ⭐ 点亮 / 取消点亮（点一下亮，再点一下灭）
  const toggleLit = (city: City) => {
    if (isGuest) {
      Alert.alert('游客模式', '注册或登录后即可点亮足迹');
      return;
    }
    const existing = findVisit(city.id);
    if (existing) {
      deleteVisit(existing.id);
      mapRef.current?.setCityLit(city.id, false);
    } else {
      createVisit({
        cityId: city.id,
        cityName: city.name,
        country: city.country,
        province: city.province,
        lat: city.lat,
        lng: city.lng,
        date: todayStr(),
        type: 'travel',
      });
      mapRef.current?.setCityLit(city.id, true, 'travel');
    }
  };

  // ✏️ 添加这个地方的详细信息
  const goEdit = (city: City) => {
    const existing = findVisit(city.id);
    if (isGuest) {
      if (existing) {
        router.push({ pathname: '/visit/[id]', params: { id: existing.id, readonly: '1' } });
      } else {
        Alert.alert('游客模式', '注册或登录后即可记录足迹信息');
      }
      return;
    }
    if (existing) {
      router.push({ pathname: '/visit/[id]', params: { id: existing.id } });
    } else {
      router.push({
        pathname: '/visit/[id]',
        params: {
          id: 'new',
          cityId: city.id,
          cityName: city.name,
          country: city.country,
          province: city.province,
          lat: String(city.lat),
          lng: String(city.lng),
        },
      });
    }
  };

  const results = searchFocused ? searchCities(search).slice(0, 8) : [];

  return (
    <ThemedView style={styles.container}>
      {/* 地图铺满底层 */}
      <View style={styles.mapFill}>
        <MapView
          ref={mapRef}
          visits={filteredVisits}
          onlyVisited={onlyVisited}
          selectMode={selectMode}
          lowAccuracy={lowAccuracy}
          onCityTap={onCityTap}
          onRegionChange={setRegion}
          onMapInteract={() => { setSelected(null); setToolsOpen(false); }}
        />
      </View>

      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        edges={['top']}
        pointerEvents="box-none">
        <View style={styles.header}>
          <View style={styles.iconBtn} />
          <View style={styles.titleWrap}>
            <ThemedText style={styles.appName}>Apoint</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">迹点 已点亮 {visitedCount} 城</ThemedText>
          </View>
          <Pressable
            onPress={() => router.push('/profile')}
            hitSlop={10}
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: theme.backgroundElement },
              pressed && { opacity: 0.7 },
            ]}>
            <ThemedText style={styles.iconBtnText}>☰</ThemedText>
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <View style={[styles.searchBox, { backgroundColor: theme.backgroundElement, borderColor: searchFocused ? theme.accent : theme.border }]}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.searchIcon}>🔍</ThemedText>
            <TextInput
              value={search}
              onChangeText={setSearch}
              onFocus={() => { setSearchFocused(true); setToolsOpen(false); }}
              onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
              placeholder="搜索城市或国家…"
              placeholderTextColor={theme.textSecondary}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} hitSlop={12}>
                <ThemedText type="small" themeColor="textSecondary">✕</ThemedText>
              </Pressable>
            )}
          </View>

          {searchFocused && results.length > 0 && (
            <View style={[styles.dropdown, { backgroundColor: theme.background, borderColor: theme.border }]}>
              {results.map((city) => (
                <Pressable
                  key={city.id}
                  onPress={() => onSearchSelect(city)}
                  style={({ pressed }) => [styles.dropdownItem, pressed && { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText>{city.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">{city.country}</ThemedText>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </SafeAreaView>

      <View style={styles.mapOverlay} pointerEvents="box-none">
        {/* 当前地区 / 已选择信息条 */}
        <View style={styles.regionPill} pointerEvents="none">
          <View style={[styles.regionPillInner, { backgroundColor: 'rgba(255,255,255,0.92)', borderColor: theme.border }]}>
            <ThemedText type="small" style={{ color: theme.accentDim }}>
              📍 {selected ? `已选择：${selected.province ? selected.province + ' ' : ''}${selected.name}` : `当前地区 ${region}`}
            </ThemedText>
          </View>
        </View>

        {/* 简洁信息气泡：地区信息 + 是否点亮 */}
        {selected && !selectMode && (
          <View style={[styles.infoCard, { backgroundColor: '#fff', borderColor: theme.border }]}>
            <View style={styles.infoHead}>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.infoName}>{selected.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {selected.province ? `${selected.province} ` : ''}{selected.country}
                </ThemedText>
              </View>
              <Pressable onPress={closeSelection} hitSlop={10} style={styles.infoClose}>
                <ThemedText type="small" themeColor="textSecondary">✕</ThemedText>
              </Pressable>
            </View>
            <View style={styles.infoStatusRow}>
              {isLit ? (
                <>
                  <ThemedText type="small" style={{ color: theme.visited, fontWeight: '700' }}>✦ 已点亮</ThemedText>
                  {selVisit?.date ? (
                    <ThemedText type="small" themeColor="textSecondary">📅 {selVisit.date}{selVisit.endDate ? ` ~ ${selVisit.endDate}` : ''}</ThemedText>
                  ) : null}
                </>
              ) : (
                <ThemedText type="small" themeColor="textSecondary">未点亮 点右下角 ⭐ 点亮</ThemedText>
              )}
            </View>
            {isWished && (
              <ThemedText type="small" style={{ color: theme.glow, marginTop: 4 }}>♡ 已加入愿望清单</ThemedText>
            )}
          </View>
        )}

        {/* 标签筛选条 */}
        {allTags.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tagFilterRow}>
            <Pressable
              onPress={() => setTagFilter(null)}
              style={[styles.tagChip, tagFilter === null && { backgroundColor: theme.accent }]}>
              <ThemedText
                type="small"
                style={tagFilter === null ? { color: '#fff', fontWeight: '700' } : undefined}
                themeColor={tagFilter === null ? undefined : 'textSecondary'}>
                全部
              </ThemedText>
            </Pressable>
            {allTags.map((t) => (
              <Pressable
                key={t}
                onPress={() => setTagFilter(tagFilter === t ? null : t)}
                style={[styles.tagChip, tagFilter === t && { backgroundColor: theme.accent }]}>
                <ThemedText
                  type="small"
                  style={tagFilter === t ? { color: '#fff', fontWeight: '700' } : undefined}
                  themeColor={tagFilter === t ? undefined : 'textSecondary'}>
                  {t}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* 选中后的操作条：点亮 / 详情 / 确定 */}
        {selected && !selectMode && (
          <View style={styles.actionBar}>
            <Pressable
              onPress={() => toggleLit(selected)}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: isLit ? theme.visited : theme.backgroundElement, borderColor: isLit ? theme.visited : theme.border },
                pressed && { opacity: 0.8 },
              ]}>
              <ThemedText style={[styles.actionText, isLit && { color: '#fff' }]}>
                {isLit ? '⭐ 已点亮' : '⭐ 点亮'}
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => toggleWish(selected)}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: isWished ? theme.glow : theme.backgroundElement, borderColor: isWished ? theme.glow : theme.border },
                pressed && { opacity: 0.8 },
              ]}>
              <ThemedText style={[styles.actionText, isWished && { color: '#fff' }]}>
                {isWished ? '♡ 已想去' : '♡ 想去'}
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => goEdit(selected)}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && { opacity: 0.8 },
              ]}>
              <ThemedText style={styles.actionText}>✏️ 详情</ThemedText>
            </Pressable>
            <Pressable
              onPress={closeSelection}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: theme.accent, borderColor: theme.accent },
                pressed && { opacity: 0.85 },
              ]}>
              <ThemedText style={[styles.actionText, { color: '#fff' }]}>✓ 确定</ThemedText>
            </Pressable>
          </View>
        )}

        {/* 右下角 FAB 工具组 */}
        <View style={styles.fabGroup} pointerEvents="box-none">
          {toolsOpen && (
            <View style={styles.toolsCol}>
              <ToolButton label={selectMode ? '退出选择' : '选择模式'} emoji={selectMode ? '✕' : '🖱'} onPress={toggleSelectMode} hint={selectMode ? '取消蓝框' : '点地区变蓝框'} />
              <ToolButton label={onlyVisited ? '显示全部' : '仅看点亮'} emoji={onlyVisited ? '🌐' : '✨'} onPress={toggleOnlyVisited} hint={onlyVisited ? '恢复正常' : '弱化其他'} />
              <ToolButton label={lowAccuracy ? '切换到高精度' : '切换到低精度'} emoji="🎚" onPress={toggleAccuracy} />
              <ToolButton label="定位" emoji={locating ? '…' : '🧭'} onPress={onLocate} hint="我的位置" />
            </View>
          )}
          <Pressable
            onPress={() => setToolsOpen((o) => !o)}
            style={({ pressed }) => [
              styles.fab,
              { backgroundColor: toolsOpen ? theme.accentDim : theme.accent },
              pressed && { opacity: 0.85 },
            ]}>
            <ThemedText style={styles.fabIcon}>{toolsOpen ? '✕' : '＋'}</ThemedText>
          </Pressable>
        </View>

        {isGuest && (
          <View style={styles.guestBanner}>
            <View style={[styles.guestBannerInner, { backgroundColor: 'rgba(255,255,255,0.92)', borderColor: theme.border }]}>
              <ThemedText type="small" themeColor="textSecondary">
                游客模式 仅可查看，点右上角 ☰ 注册登录后可编辑
              </ThemedText>
            </View>
          </View>
        )}
      </View>
    </ThemedView>
  );
}

function ToolButton({ label, emoji, hint, onPress }: { label: string; emoji: string; hint?: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.toolRow, pressed && { opacity: 0.7 }]}>
      <View style={[styles.toolHint, { backgroundColor: 'rgba(255,255,255,0.95)', borderColor: theme.border }]}>
        <ThemedText type="small" themeColor="textSecondary">{hint ? `${label} ${hint}` : label}</ThemedText>
      </View>
      <View style={[styles.toolCircle, { backgroundColor: theme.accent }]}>
        <ThemedText style={styles.toolEmoji}>{emoji}</ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    zIndex: 20,
    elevation: 10,
  },
  mapFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  mapOverlay: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.two,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: { fontSize: 20, fontWeight: '700' },
  titleWrap: { alignItems: 'center' },
  appName: { fontSize: 22, fontWeight: '800', letterSpacing: 1 },
  searchWrap: { marginTop: Spacing.two, zIndex: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 2,
    borderWidth: 1.5,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15 },
  dropdown: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  dropdownItem: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  regionPill: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  regionPillInner: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: 7,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  infoCard: {
    position: 'absolute',
    bottom: 170,
    alignSelf: 'center',
    width: 280,
    borderRadius: 14,
    borderWidth: 1,
    padding: Spacing.three,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  infoHead: { flexDirection: 'row', alignItems: 'flex-start' },
  infoName: { fontSize: 18, fontWeight: '700' },
  infoClose: { paddingHorizontal: 4, paddingVertical: 2 },
  infoStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  tagFilterRow: {
    position: 'absolute',
    top: 70,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  tagChip: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  actionBar: {
    position: 'absolute',
    right: Spacing.three,
    bottom: 170,
    gap: Spacing.two,
  },
  actionBtn: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'flex-end',
    alignSelf: 'flex-end',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
  fabGroup: {
    position: 'absolute',
    right: Spacing.three,
    bottom: 90,
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  toolsCol: { gap: Spacing.two, alignItems: 'flex-end' },
  toolRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  toolHint: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  toolCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  toolEmoji: { fontSize: 20 },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabIcon: { color: '#fff', fontSize: 26, fontWeight: '600' },
  guestBanner: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: 30,
    paddingHorizontal: Spacing.three,
  },
  guestBannerInner: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    alignItems: 'center',
  },
});
