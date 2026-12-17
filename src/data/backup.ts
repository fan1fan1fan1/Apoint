import AsyncStorage from '@react-native-async-storage/async-storage';

import { keeperLoad, keeperSave } from '../../modules/backup-keeper/src';

/** 公共「下载/Apoint」目录里的备份文件名 */
const BACKUP_FILE = 'apoint-backup.json';
const KEY_PREFIXES = ['footprint.', 'apoint.'];
const USERS_KEY = 'footprint.users.v1';

async function snapshot(): Promise<string | null> {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
    KEY_PREFIXES.some((p) => k.startsWith(p)),
  );
  if (!keys.length) return null;
  const pairs = await AsyncStorage.multiGet(keys);
  const data: Record<string, string> = {};
  for (const [k, v] of pairs) {
    if (typeof v === 'string') data[k] = v;
  }
  if (!Object.keys(data).length) return null;
  return JSON.stringify({ savedAt: Date.now(), version: 1, data });
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** 数据变化后延迟写一次备份，避免频繁 IO */
export function queueBackup() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    snapshot()
      .then((json) => (json ? keeperSave(BACKUP_FILE, json) : null))
      .catch(() => {});
  }, 800);
}

/**
 * 本机没有账号时，从公共下载目录把账号、密码、足迹读回来。
 * 卸载重装后第一次启动会走到这里，这就是「账号永久保留」的实现。
 */
export async function restoreIfEmpty(): Promise<boolean> {
  try {
    const usersRaw = await AsyncStorage.getItem(USERS_KEY);
    if (usersRaw && usersRaw !== '[]') return false;

    const raw = await keeperLoad(BACKUP_FILE);
    if (!raw) return false;

    const parsed = JSON.parse(raw) as { data?: Record<string, string> };
    const entries = Object.entries(parsed.data ?? {}).filter(([, v]) => typeof v === 'string') as [
      string,
      string,
    ][];
    if (!entries.length) return false;

    await AsyncStorage.multiSet(entries);
    return true;
  } catch {
    return false;
  }
}
