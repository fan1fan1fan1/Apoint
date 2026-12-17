import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from './auth';
import { queueBackup } from './backup';
import type { Attraction, Visit, WishCity } from './types';

const STORAGE_KEY = 'footprint.visits.v2';
const WISH_KEY = 'footprint.wishes.v1';

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Haversine 距离（公里） */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type StoreContextValue = {
  visits: Visit[];
  wishes: WishCity[];
  loading: boolean;
  getVisit: (id: string) => Visit | undefined;
  myVisits: Visit[];
  allVisits: Visit[];
  upsertVisit: (visit: Visit) => void;
  deleteVisit: (id: string) => void;
  createVisit: (data: Partial<Visit>) => Visit;
  addAttraction: (visitId: string, attraction: Omit<Attraction, 'id'>) => void;
  deleteAttraction: (visitId: string, attractionId: string) => void;
  // 愿望清单
  addWish: (data: Partial<WishCity>) => void;
  removeWish: (id: string) => void;
  myWishes: WishCity[];
  // 统计
  stats: {
    cityCount: number;
    provinceCount: number;
    countryCount: number;
    totalCost: number;
    chinaProgress: number;
    farthestCity?: { name: string; distance: number };
    yearly: Record<string, number>;
    monthly: Record<string, number>;
  };
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function FootprintProvider({ children }: { children: ReactNode }) {
  const { user, isGuest } = useAuth();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [wishes, setWishes] = useState<WishCity[]>([]);
  const [loading, setLoading] = useState(true);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [vRaw, wRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(WISH_KEY),
        ]);
        if (vRaw) setVisits(JSON.parse(vRaw));
        if (wRaw) setWishes(JSON.parse(wRaw));
      } catch {
        // 忽略
      } finally {
        loaded.current = true;
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(visits)).catch(() => { });
    queueBackup();
  }, [visits]);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(WISH_KEY, JSON.stringify(wishes)).catch(() => { });
    queueBackup();
  }, [wishes]);

  const myVisits = useMemo(() => {
    if (!user) return [];
    return visits
      .filter((v) => v.userId === user.id)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [visits, user]);

  const myWishes = useMemo(() => {
    if (!user) return [];
    return wishes.filter((w) => w.userId === user.id);
  }, [wishes, user]);

  const allVisits = isGuest ? visits : myVisits;

  const stats = useMemo(() => {
    const list = isGuest ? visits : myVisits;
    const cityIds = new Set(list.map((v) => v.cityId));
    const provinces = new Set(list.map((v) => v.province).filter(Boolean));
    const countries = new Set(list.map((v) => v.country).filter(Boolean));
    const totalCost = list.reduce((s, v) => s + (v.cost ?? 0), 0);

    // 国内 34 省进度（含港澳台）
    const CHINA_PROVINCES = [
      '北京', '天津', '上海', '重庆', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江',
      '江苏', '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东',
      '广西', '海南', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏',
      '新疆', '台湾', '香港', '澳门',
    ];
    const visitedProvinces = CHINA_PROVINCES.filter((p) => provinces.has(p));
    const chinaProgress = Math.round((visitedProvinces.length / CHINA_PROVINCES.length) * 100);

    // 最远城市（按经纬度跨度近似，不依赖定位）
    let farthest: { name: string; distance: number } | undefined;
    if (list.length > 1) {
      let maxD = 0;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const d = distanceKm(list[i].lat, list[i].lng, list[j].lat, list[j].lng);
          if (d > maxD) {
            maxD = d;
            farthest = { name: `${list[i].cityName} ↔ ${list[j].cityName}`, distance: d };
          }
        }
      }
    }

    // 年度 / 月度分布
    const yearly: Record<string, number> = {};
    const monthly: Record<string, number> = {};
    for (const v of list) {
      if (!v.date) continue;
      const y = v.date.slice(0, 4);
      yearly[y] = (yearly[y] ?? 0) + 1;
      const m = v.date.slice(5, 7);
      monthly[m] = (monthly[m] ?? 0) + 1;
    }

    return {
      cityCount: cityIds.size,
      provinceCount: provinces.size,
      countryCount: countries.size,
      totalCost,
      chinaProgress,
      farthestCity: farthest,
      yearly,
      monthly,
    };
  }, [visits, myVisits, isGuest]);

  const value = useMemo<StoreContextValue>(() => {
    const getVisit = (id: string) => visits.find((v) => v.id === id);

    const upsertVisit = (visit: Visit) => {
      setVisits((prev) => {
        const idx = prev.findIndex((v) => v.id === visit.id);
        const next = [...prev];
        if (idx >= 0) next[idx] = { ...visit, updatedAt: Date.now() };
        else next.push({ ...visit, createdAt: visit.createdAt || Date.now(), updatedAt: Date.now() });
        return next;
      });
    };

    const deleteVisit = (id: string) => {
      setVisits((prev) => prev.filter((v) => v.id !== id));
    };

    const createVisit = (data: Partial<Visit>): Visit => {
      const visit: Visit = {
        id: uid('visit'),
        userId: user?.id ?? 'guest',
        cityId: data.cityId ?? '',
        cityName: data.cityName ?? '',
        country: data.country ?? '',
        province: data.province,
        lat: data.lat ?? 0,
        lng: data.lng ?? 0,
        date: data.date ?? '',
        endDate: data.endDate,
        type: data.type ?? 'travel',
        tags: data.tags ?? [],
        cost: data.cost,
        companions: data.companions ?? '',
        notes: data.notes ?? '',
        images: data.images ?? [],
        attractions: data.attractions ?? [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setVisits((prev) => [visit, ...prev]);
      return visit;
    };

    const addAttraction = (visitId: string, attraction: Omit<Attraction, 'id'>) => {
      setVisits((prev) =>
        prev.map((v) =>
          v.id === visitId
            ? {
              ...v,
              attractions: [...v.attractions, { ...attraction, id: uid('att') }],
              updatedAt: Date.now(),
            }
            : v,
        ),
      );
    };

    const deleteAttraction = (visitId: string, attractionId: string) => {
      setVisits((prev) =>
        prev.map((v) =>
          v.id === visitId
            ? {
              ...v,
              attractions: v.attractions.filter((a) => a.id !== attractionId),
              updatedAt: Date.now(),
            }
            : v,
        ),
      );
    };

    const addWish = (data: Partial<WishCity>) => {
      const w: WishCity = {
        id: uid('wish'),
        userId: user?.id ?? 'guest',
        cityId: data.cityId ?? '',
        cityName: data.cityName ?? '',
        country: data.country ?? '',
        province: data.province,
        lat: data.lat ?? 0,
        lng: data.lng ?? 0,
        reason: data.reason,
        createdAt: Date.now(),
      };
      setWishes((prev) => [w, ...prev]);
    };

    const removeWish = (id: string) => {
      setWishes((prev) => prev.filter((w) => w.id !== id));
    };

    return {
      visits,
      wishes,
      loading,
      getVisit,
      myVisits,
      allVisits,
      upsertVisit,
      deleteVisit,
      createVisit,
      addAttraction,
      deleteAttraction,
      addWish,
      removeWish,
      myWishes,
      stats,
    };
  }, [visits, wishes, loading, user, myVisits, allVisits, myWishes, stats]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useFootprint() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useFootprint must be used within FootprintProvider');
  return ctx;
}
