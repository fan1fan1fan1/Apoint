import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from './auth';
import type { Attraction, Visit } from './types';

const STORAGE_KEY = 'footprint.visits.v1';

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

type StoreContextValue = {
  visits: Visit[];
  loading: boolean;
  getVisit: (id: string) => Visit | undefined;
  /** 当前用户的足迹 */
  myVisits: Visit[];
  /** 所有足迹（游客模式可查看全局，目前等同 myVisits） */
  allVisits: Visit[];
  upsertVisit: (visit: Visit) => void;
  deleteVisit: (id: string) => void;
  createVisit: (data: Partial<Visit>) => Visit;
  addAttraction: (visitId: string, attraction: Omit<Attraction, 'id'>) => void;
  deleteAttraction: (visitId: string, attractionId: string) => void;
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function FootprintProvider({ children }: { children: ReactNode }) {
  const { user, isGuest } = useAuth();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setVisits(JSON.parse(raw));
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
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(visits)).catch(() => {});
  }, [visits]);

  const myVisits = useMemo(() => {
    if (!user) return [];
    return visits
      .filter((v) => v.userId === user.id)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [visits, user]);

  const allVisits = isGuest ? visits : myVisits;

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
        lat: data.lat ?? 0,
        lng: data.lng ?? 0,
        date: data.date ?? '',
        endDate: data.endDate,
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

    return {
      visits,
      loading,
      getVisit,
      myVisits,
      allVisits,
      upsertVisit,
      deleteVisit,
      createVisit,
      addAttraction,
      deleteAttraction,
    };
  }, [visits, loading, user, myVisits, isGuest]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useFootprint() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useFootprint must be used within FootprintProvider');
  return ctx;
}
