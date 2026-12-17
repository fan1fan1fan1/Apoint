import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

export type LitePosition = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

type LocationLiteModule = {
  getCurrentPosition(timeoutMs: number): Promise<LitePosition | null>;
};

const nativeModule: LocationLiteModule | null =
  Platform.OS === 'android' ? requireNativeModule<LocationLiteModule>('LocationLite') : null;

/**
 * 用系统 LocationManager 取当前位置（不依赖 Google Play 服务）。
 * 只在 Android 可用，拿不到返回 null，不会抛异常。
 */
export async function getCurrentPositionLite(timeoutMs = 45000): Promise<LitePosition | null> {
  if (!nativeModule) return null;
  try {
    return await nativeModule.getCurrentPosition(timeoutMs);
  } catch {
    return null;
  }
}
