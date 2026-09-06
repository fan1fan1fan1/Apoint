import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DatePicker } from '@/components/date-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/data/auth';
import { useFootprint } from '@/data/store';
import type { Attraction, Visit } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function todayStr() {
  const d = new Date();
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function VisitScreen() {
  const theme = useTheme();
  const { isGuest } = useAuth();
  const { getVisit, createVisit, upsertVisit, deleteVisit } =
    useFootprint();
  const params = useLocalSearchParams<{
    id: string;
    cityId?: string;
    cityName?: string;
    country?: string;
    lat?: string;
    lng?: string;
    readonly?: string;
  }>();

  const isNew = params.id === 'new';
  const readonly = isGuest || params.readonly === '1';

  const existing = isNew ? undefined : getVisit(params.id);

  const [visit, setVisit] = useState<Visit | null>(null);
  const [attractionModal, setAttractionModal] = useState(false);
  const [datePicker, setDatePicker] = useState<null | 'start' | 'end'>(null);
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrNotes, setNewAttrNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // 初始化
  useEffect(() => {
    if (isNew && params.cityId) {
      const v: Visit = {
        id: uid('visit'),
        userId: '',
        cityId: params.cityId,
        cityName: params.cityName ?? '',
        country: params.country ?? '',
        lat: Number(params.lat ?? 0),
        lng: Number(params.lng ?? 0),
        date: todayStr(),
        companions: '',
        notes: '',
        images: [],
        attractions: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setVisit(v);
    } else if (existing) {
      setVisit(existing);
    }
  }, [isNew, params.cityId, params.cityName, params.country, params.lat, params.lng, existing?.id]);

  const latest = useRef(visit);
  const savedRef = useRef(false);
  useEffect(() => {
    latest.current = visit;
  });

  // 离开时自动保存（未手动保存过才触发）
  useEffect(() => {
    return () => {
      if (savedRef.current) return;
      const v = latest.current;
      if (!v) return;
      if (isNew) {
        // 只有填了内容才保存
        if (v.date || v.companions || v.notes || v.images.length > 0 || v.attractions.length > 0) {
          createVisit(v);
        }
      } else if (existing) {
        upsertVisit(v);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Partial<Visit>) => {
    setVisit((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const onSave = () => {
    if (!visit) return;
    setSaving(true);
    savedRef.current = true;
    if (isNew) {
      createVisit(visit);
    } else {
      upsertVisit(visit);
    }
    setSaving(false);
    router.back();
  };

  const onDelete = () => {
    if (!visit || isNew) return;
    Alert.alert('删除足迹', '确定删除这条足迹记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          deleteVisit(visit.id);
          router.back();
        },
      },
    ]);
  };

  const pickImages = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.length) return;
    const uris = res.assets.map((a) => a.uri);
    update({ images: [...(visit?.images ?? []), ...uris] });
  };

  const removeImage = (idx: number) => {
    if (!visit) return;
    update({ images: visit.images.filter((_, i) => i !== idx) });
  };

  const addNewAttraction = () => {
    if (!visit || !newAttrName.trim()) return;
    const newAtt: Attraction = {
      id: uid('att'),
      name: newAttrName.trim(),
      notes: newAttrNotes.trim(),
      images: [],
    };
    update({ attractions: [...visit.attractions, newAtt] });
    setNewAttrName('');
    setNewAttrNotes('');
    setAttractionModal(false);
  };

  const removeAttraction = (attractionId: string) => {
    if (!visit) return;
    update({ attractions: visit.attractions.filter((a) => a.id !== attractionId) });
  };

  const pickAttractionImages = async (attractionId: string) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
    });
    if (res.canceled || !res.assets?.length) return;
    const uris = res.assets.map((a) => a.uri);
    if (!visit) return;
    const updated = visit.attractions.map((a) =>
      a.id === attractionId ? { ...a, images: [...a.images, ...uris] } : a,
    );
    update({ attractions: updated });
    if (!isNew && existing) upsertVisit({ ...visit, attractions: updated });
  };

  const removeAttractionImage = (attractionId: string, imgIdx: number) => {
    if (!visit) return;
    const updated = visit.attractions.map((a) =>
      a.id === attractionId
        ? { ...a, images: a.images.filter((_, i) => i !== imgIdx) }
        : a,
    );
    update({ attractions: updated });
    if (!isNew && existing) upsertVisit({ ...visit, attractions: updated });
  };

  if (!visit) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.center}>
          <ThemedText type="small" themeColor="textSecondary">
            加载中…
          </ThemedText>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headBtn}>
            <ThemedText type="small" themeColor="textSecondary">‹ 返回</ThemedText>
          </Pressable>
          <View style={styles.headerTitle}>
            <ThemedText style={styles.cityName}>{visit.cityName}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{visit.country}</ThemedText>
          </View>
          {readonly ? (
            <View style={styles.headBtn}>
              <ThemedText type="small" themeColor="textSecondary">只读</ThemedText>
            </View>
          ) : (
            <Pressable onPress={onSave} hitSlop={12} style={styles.headBtn}>
              <ThemedText type="small" style={{ color: theme.accent }}>
                {saving ? '保存中' : '保存'}
              </ThemedText>
            </Pressable>
          )}
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {/* 日期（滚轮选择，不用打字） */}
          <Section title="什么时候去的">
            <Pressable
              disabled={readonly}
              onPress={() => setDatePicker('start')}
              style={({ pressed }) => [
                styles.row,
                styles.dateRow,
                { borderColor: theme.border },
                pressed && { opacity: 0.7 },
              ]}>
              <ThemedText style={{ fontSize: 16, color: visit.date ? theme.text : theme.textSecondary }}>
                {visit.date || '选择出发日期'}
              </ThemedText>
              <ThemedText style={styles.dateIcon}>📅</ThemedText>
            </Pressable>
            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
              结束日期（可选）
            </ThemedText>
            <Pressable
              disabled={readonly}
              onPress={() => setDatePicker('end')}
              style={({ pressed }) => [
                styles.row,
                styles.dateRow,
                { borderColor: theme.border },
                pressed && { opacity: 0.7 },
              ]}>
              <ThemedText style={{ fontSize: 16, color: visit.endDate ? theme.text : theme.textSecondary }}>
                {visit.endDate || '选择结束日期'}
              </ThemedText>
              <ThemedText style={styles.dateIcon}>📅</ThemedText>
            </Pressable>
          </Section>

          {/* 同伴 */}
          <Section title="跟谁去的">
            <View style={[styles.row, { borderColor: theme.border }]}>
              <TextInput
                value={visit.companions}
                onChangeText={(t) => update({ companions: t })}
                placeholder="家人、朋友、恋人…"
                placeholderTextColor={theme.textSecondary}
                editable={!readonly}
                style={[styles.input, { color: theme.text }]}
              />
            </View>
          </Section>

          {/* 笔记 */}
          <Section title="游记笔记">
            <View style={[styles.textAreaWrap, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
              <TextInput
                value={visit.notes}
                onChangeText={(t) => update({ notes: t })}
                placeholder="记录这段旅程的故事…"
                placeholderTextColor={theme.textSecondary}
                editable={!readonly}
                multiline
                style={[styles.textArea, { color: theme.text }]}
              />
            </View>
          </Section>

          {/* 照片 */}
          <Section title={`照片 (${visit.images.length})`}>
            <View style={styles.imageGrid}>
              {visit.images.map((uri, idx) => (
                <Pressable
                  key={idx}
                  onLongPress={() => !readonly && removeImage(idx)}
                  style={styles.imageItem}>
                  <Image source={{ uri }} style={styles.image} />
                </Pressable>
              ))}
              {!readonly && (
                <Pressable
                  onPress={pickImages}
                  style={[styles.addImageBtn, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                  <ThemedText style={styles.plus}>+</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">添加</ThemedText>
                </Pressable>
              )}
            </View>
            {!readonly && visit.images.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                长按图片可删除
              </ThemedText>
            )}
          </Section>

          {/* 景点标注 */}
          <Section title={`景点标注 (${visit.attractions.length})`}>
            {visit.attractions.map((attr) => (
              <View key={attr.id} style={[styles.attractionCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
                <View style={styles.attractionHead}>
                  <ThemedText style={styles.attractionName}>📍 {attr.name}</ThemedText>
                  {!readonly && (
                    <Pressable onPress={() => removeAttraction(attr.id)} hitSlop={8}>
                      <ThemedText type="small" style={{ color: theme.danger }}>删除</ThemedText>
                    </Pressable>
                  )}
                </View>
                {attr.notes ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.attrNotes}>
                    {attr.notes}
                  </ThemedText>
                ) : null}
                {attr.images.length > 0 && (
                  <View style={styles.imageGrid}>
                    {attr.images.map((uri, idx) => (
                      <Pressable
                        key={idx}
                        onLongPress={() => !readonly && removeAttractionImage(attr.id, idx)}
                        style={styles.imageItem}>
                        <Image source={{ uri }} style={styles.image} />
                      </Pressable>
                    ))}
                  </View>
                )}
                {!readonly && (
                  <Pressable
                    onPress={() => pickAttractionImages(attr.id)}
                    style={[styles.addImageSmallBtn, { borderColor: theme.accent }]}>
                    <ThemedText type="small" style={{ color: theme.accent }}>+ 添加景点照片</ThemedText>
                  </Pressable>
                )}
              </View>
            ))}
            {!readonly && (
              <Pressable
                onPress={() => setAttractionModal(true)}
                style={[styles.addAttractionBtn, { borderColor: theme.accent }]}>
                <ThemedText style={{ color: theme.accent }}>+ 添加景点</ThemedText>
              </Pressable>
            )}
          </Section>

          {!readonly && !isNew && (
            <Pressable onPress={onDelete} style={styles.deleteBtn}>
              <ThemedText style={{ color: theme.danger }}>删除此足迹</ThemedText>
            </Pressable>
          )}
        </ScrollView>

        {/* 添加景点弹窗 */}
        <Modal visible={attractionModal} transparent animationType="slide" onRequestClose={() => setAttractionModal(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.background }]}>
              <ThemedText style={styles.modalTitle}>添加景点</ThemedText>
              <View style={[styles.row, { borderColor: theme.border }]}>
                <TextInput
                  value={newAttrName}
                  onChangeText={setNewAttrName}
                  placeholder="景点名称"
                  placeholderTextColor={theme.textSecondary}
                  autoFocus
                  style={[styles.input, { color: theme.text }]}
                />
              </View>
              <View style={[styles.textAreaWrap, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}>
                <TextInput
                  value={newAttrNotes}
                  onChangeText={setNewAttrNotes}
                  placeholder="备注（可选）"
                  placeholderTextColor={theme.textSecondary}
                  multiline
                  style={[styles.textArea, { color: theme.text }]}
                />
              </View>
              <View style={styles.modalBtns}>
                <Pressable onPress={() => setAttractionModal(false)} style={styles.modalBtn}>
                  <ThemedText type="small" themeColor="textSecondary">取消</ThemedText>
                </Pressable>
                <Pressable
                  onPress={addNewAttraction}
                  disabled={!newAttrName.trim()}
                  style={[styles.modalBtn, { opacity: newAttrName.trim() ? 1 : 0.4 }]}>
                  <ThemedText type="small" style={{ color: theme.accent }}>添加</ThemedText>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* 出发日期滚轮选择 */}
        <DatePicker
          visible={datePicker === 'start'}
          title="出发日期"
          initialDate={visit.date}
          onConfirm={(d) => { update({ date: d }); setDatePicker(null); }}
          onCancel={() => setDatePicker(null)}
        />
        {/* 结束日期滚轮选择（可清除） */}
        <DatePicker
          visible={datePicker === 'end'}
          title="结束日期"
          initialDate={visit.endDate}
          allowClear
          onConfirm={(d) => { update({ endDate: d }); setDatePicker(null); }}
          onClear={() => { update({ endDate: '' }); setDatePicker(null); }}
          onCancel={() => setDatePicker(null)}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={sectionStyles.section}>
      <ThemedText style={[sectionStyles.sectionTitle, { color: theme.accentDim }]}>{title}</ThemedText>
      <View style={sectionStyles.sectionBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
  },
  headBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  headerTitle: { flex: 1, alignItems: 'center' },
  cityName: { fontSize: 20, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, paddingBottom: 80 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 2,
    marginTop: Spacing.one,
  },
  input: { flex: 1, paddingVertical: 12, fontSize: 16 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: Spacing.three,
  },
  dateIcon: { fontSize: 16 },
  textAreaWrap: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minHeight: 100,
    marginTop: Spacing.one,
  },
  textArea: { flex: 1, fontSize: 15, lineHeight: 22, minHeight: 80 },
  hint: { marginTop: Spacing.two, marginBottom: Spacing.one },
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  imageItem: { width: 100, height: 100, borderRadius: 12, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  addImageBtn: {
    width: 100,
    height: 100,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { fontSize: 24, color: '#94A3B8' },
  attractionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: Spacing.three,
    marginTop: Spacing.two,
  },
  attractionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  attractionName: { fontSize: 16, fontWeight: '600' },
  attrNotes: { marginTop: 6, lineHeight: 20 },
  addImageSmallBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
  },
  addAttractionBtn: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: Spacing.two,
  },
  deleteBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    marginTop: Spacing.four,
  },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: Spacing.four,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: Spacing.three },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.three, marginTop: Spacing.three },
  modalBtn: { paddingHorizontal: 16, paddingVertical: 8 },
});

const sectionStyles = StyleSheet.create({
  section: { marginBottom: Spacing.four },
  sectionTitle: { fontSize: 14, fontWeight: '600', marginBottom: Spacing.one },
  sectionBody: {},
});
