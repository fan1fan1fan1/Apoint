import '@/global.css';

import { Platform } from 'react-native';

/**
 * 足迹记忆地图色板：清爽白底 + 天空蓝主调，适合地图与旅行主题。
 */
export const Colors = {
  light: {
    text: '#1E293B',
    background: '#FFFFFF',
    backgroundElement: '#F1F5F9',
    backgroundSelected: '#E0E7FF',
    textSecondary: '#64748B',
    accent: '#0EA5E9',
    accentDim: '#0284C7',
    border: '#E2E8F0',
    timeline: '#0EA5E9',
    glow: '#38BDF8',
    danger: '#EF4444',
    success: '#10B981',
    visited: '#F59E0B',
    visitedGlow: '#FBBF24',
  },
  dark: {
    text: '#1E293B',
    background: '#FFFFFF',
    backgroundElement: '#F1F5F9',
    backgroundSelected: '#E0E7FF',
    textSecondary: '#64748B',
    accent: '#0EA5E9',
    accentDim: '#0284C7',
    border: '#E2E8F0',
    timeline: '#0EA5E9',
    glow: '#38BDF8',
    danger: '#EF4444',
    success: '#10B981',
    visited: '#F59E0B',
    visitedGlow: '#FBBF24',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
