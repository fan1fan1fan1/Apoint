import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const ITEM_H = 44;
const VISIBLE = 5;
const SIDE_PAD = ((VISIBLE - 1) / 2) * ITEM_H; // 上下留白，让首末项能滚到中间

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function daysInMonth(y: number, m: number) {
  return new Date(y, m, 0).getDate(); // m 为 1-based
}

function parseDate(s?: string | null): { y: number; m: number; d: number } | null {
  if (!s) return null;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

type WheelColumnProps = {
  values: number[];
  value: number;
  suffix: string;
  onChange: (v: number) => void;
};

function WheelColumn({ values, value, suffix, onChange }: WheelColumnProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [ready, setReady] = useState(false);
  const index = Math.max(0, values.indexOf(value));

  // 挂载后滚到初始选中项
  useEffect(() => {
    const t = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: index * ITEM_H, animated: false });
      setReady(true);
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 选中项被外部改变时（如切换月份后天数变化）跟随滚动
  useEffect(() => {
    if (ready) scrollRef.current?.scrollTo({ y: index * ITEM_H, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, values.length]);

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
    const clamped = Math.max(0, Math.min(values.length - 1, idx));
    if (values[clamped] !== value) onChange(values[clamped]);
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.wheel}
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM_H}
      decelerationRate="fast"
      onMomentumScrollEnd={handleScrollEnd}
      onScrollEndDrag={handleScrollEnd}
      contentContainerStyle={styles.wheelContent}>
      {values.map((v) => {
        const active = v === value;
        return (
          <View key={v} style={styles.item}>
            <ThemedText style={[styles.itemText, active && styles.itemTextActive]}>
              {v}
              {suffix}
            </ThemedText>
          </View>
        );
      })}
    </ScrollView>
  );
}

type DatePickerProps = {
  visible: boolean;
  title: string;
  /** YYYY-MM-DD，为空则默认今天 */
  initialDate?: string;
  /** 结束日期等可选项时显示“清除”按钮 */
  allowClear?: boolean;
  onConfirm: (date: string) => void;
  onClear?: () => void;
  onCancel: () => void;
};

export function DatePicker({
  visible,
  title,
  initialDate,
  allowClear,
  onConfirm,
  onClear,
  onCancel,
}: DatePickerProps) {
  const theme = useTheme();

  const years = useMemo(() => {
    const arr: number[] = [];
    const thisYear = new Date().getFullYear();
    for (let y = thisYear; y >= 1950; y--) arr.push(y);
    return arr;
  }, []);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);

  const [y, setY] = useState(new Date().getFullYear());
  const [m, setM] = useState(new Date().getMonth() + 1);
  const [d, setD] = useState(new Date().getDate());

  // 每次打开时按初始日期重置
  useEffect(() => {
    if (!visible) return;
    const p = parseDate(initialDate);
    const now = new Date();
    setY(p?.y ?? now.getFullYear());
    setM(p?.m ?? now.getMonth() + 1);
    setD(p?.d ?? now.getDate());
  }, [visible, initialDate]);

  const maxDay = daysInMonth(y, m);
  const days = useMemo(() => Array.from({ length: maxDay }, (_, i) => i + 1), [maxDay]);
  const safeD = Math.min(d, maxDay);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: theme.background }]}>
          <View style={styles.header}>
            <Pressable onPress={onCancel} style={styles.headerBtn} hitSlop={10}>
              <ThemedText type="small" themeColor="textSecondary">取消</ThemedText>
            </Pressable>
            <ThemedText style={styles.title}>{title}</ThemedText>
            <Pressable
              onPress={() => onConfirm(`${y}-${pad(m)}-${pad(safeD)}`)}
              style={styles.headerBtn}
              hitSlop={10}>
              <ThemedText type="small" style={{ color: theme.accent, fontWeight: '700' }}>
                确定
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.wheelsWrap}>
            {/* 中间选中高亮条 */}
            <View
              pointerEvents="none"
              style={[
                styles.highlight,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            />
            <WheelColumn values={years} value={y} suffix="年" onChange={setY} />
            <WheelColumn values={months} value={m} suffix="月" onChange={setM} />
            <WheelColumn values={days} value={safeD} suffix="日" onChange={setD} />
          </View>

          {allowClear && (
            <Pressable
              onPress={onClear}
              style={({ pressed }) => [styles.clearBtn, { borderColor: theme.border }, pressed && { opacity: 0.7 }]}>
              <ThemedText type="small" themeColor="textSecondary">清除日期</ThemedText>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  headerBtn: { paddingHorizontal: 8, paddingVertical: 6, minWidth: 56 },
  title: { fontSize: 16, fontWeight: '700' },
  wheelsWrap: {
    flexDirection: 'row',
    height: ITEM_H * VISIBLE,
    position: 'relative',
  },
  highlight: {
    position: 'absolute',
    top: SIDE_PAD,
    left: 0,
    right: 0,
    height: ITEM_H,
    borderRadius: 10,
    borderWidth: 1,
  },
  wheel: { flex: 1 },
  wheelContent: { paddingVertical: SIDE_PAD },
  item: {
    height: ITEM_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { fontSize: 18, color: '#94A3B8', fontWeight: '500' },
  itemTextActive: { fontSize: 20, color: '#0EA5E9', fontWeight: '800' },
  clearBtn: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.three,
  },
});
