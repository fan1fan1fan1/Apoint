import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type FontScale = 'small' | 'normal' | 'large';

const SETTINGS_KEY = 'apoint.settings.v1';

export const FONT_SCALE_FACTOR: Record<FontScale, number> = {
    small: 0.9,
    normal: 1,
    large: 1.15,
};

export const APP_VERSION = '2.0.0';
export const APP_NAME = 'Apoint · 迹点';

type SettingsContextValue = {
    fontScale: FontScale;
    setFontScale: (s: FontScale) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
    const [fontScale, setFontScaleState] = useState<FontScale>('normal');

    useEffect(() => {
        (async () => {
            try {
                const raw = await AsyncStorage.getItem(SETTINGS_KEY);
                if (raw) {
                    const s = JSON.parse(raw);
                    if (s.fontScale) setFontScaleState(s.fontScale);
                }
            } catch {
                // 忽略
            }
        })();
    }, []);

    const value = useMemo<SettingsContextValue>(
        () => ({
            fontScale,
            setFontScale: (s) => {
                setFontScaleState(s);
                AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ fontScale: s })).catch(() => { });
            },
        }),
        [fontScale],
    );

    return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
    const ctx = useContext(SettingsContext);
    if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
    return ctx;
}
