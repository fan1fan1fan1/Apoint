import { requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type BackupKeeperModule = {
  save(name: string, content: string): Promise<boolean>;
  load(name: string): Promise<string | null>;
};

const nativeModule: BackupKeeperModule | null =
  Platform.OS === 'android' ? requireNativeModule<BackupKeeperModule>('BackupKeeper') : null;

/** 写入公共下载目录（卸载不会删） */
export async function keeperSave(name: string, content: string): Promise<boolean> {
  if (!nativeModule) return false;
  try {
    return await nativeModule.save(name, content);
  } catch {
    return false;
  }
}

/** 从公共下载目录读取 */
export async function keeperLoad(name: string): Promise<string | null> {
  if (!nativeModule) return null;
  try {
    return await nativeModule.load(name);
  } catch {
    return null;
  }
}
