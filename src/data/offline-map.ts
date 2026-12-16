import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

/** 离线底图缓存：把瓦片、Leaflet 库、行政区边界下载到本机文件系统 */

export type OfflinePreset = 'overview' | 'hd' | 'viewport';

export type OfflineMapConfig = {
  preset: OfflinePreset;
  zmin: number;
  zmax: number;
  /** [西, 南, 东, 北] */
  bbox: [number, number, number, number];
  /** 离线目录 file:// 路径 */
  dir: string;
  boundaries: boolean;
  tileCount: number;
  bytes: number;
  createdAt: number;
};

export type OfflineProgress = {
  phase: 'tiles' | 'leaflet' | 'boundaries' | 'done';
  done: number;
  total: number;
};

const CONFIG_KEY = 'footprint.offline-map.v1';
const ROOT = 'map-offline/';

/** 中国范围（含港澳台与南海诸岛） */
export const CHINA_BBOX: [number, number, number, number] = [73, 17, 136, 54];

export const OFFLINE_PRESETS: {
  key: OfflinePreset;
  label: string;
  desc: string;
  zmin: number;
  zmax: number;
}[] = [
  {
    key: 'overview',
    label: '全国概览',
    desc: '缩放 3–6 级，能看清省界和城市位置，体积小',
    zmin: 3,
    zmax: 6,
  },
  {
    key: 'hd',
    label: '全国高精度',
    desc: '缩放 3–9 级，可放大到街道级，体积大、下载久',
    zmin: 3,
    zmax: 9,
  },
  {
    key: 'viewport',
    label: '仅当前视野',
    desc: '只缓存地图当前显示的区域（附近 3 个缩放级别）',
    zmin: 0,
    zmax: 0,
  },
];

export function isOfflineSupported() {
  return Platform.OS !== 'web' && !!FileSystem.documentDirectory;
}

export function rootDir(): string | null {
  if (!FileSystem.documentDirectory) return null;
  return FileSystem.documentDirectory + ROOT;
}

function lon2x(lon: number, z: number) {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function lat2y(lat: number, z: number) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z,
  );
}

export function tileRange(bbox: [number, number, number, number], z: number) {
  const n = 2 ** z;
  const xMin = Math.max(0, Math.min(n - 1, lon2x(bbox[0], z)));
  const xMax = Math.max(0, Math.min(n - 1, lon2x(bbox[2], z)));
  const yMin = Math.max(0, Math.min(n - 1, lat2y(bbox[3], z)));
  const yMax = Math.max(0, Math.min(n - 1, lat2y(bbox[1], z)));
  return { xMin, xMax, yMin, yMax };
}

export function countTiles(bbox: [number, number, number, number], zmin: number, zmax: number) {
  let total = 0;
  for (let z = zmin; z <= zmax; z++) {
    const r = tileRange(bbox, z);
    total += (r.xMax - r.xMin + 1) * (r.yMax - r.yMin + 1);
  }
  return total;
}

function tileUrl(z: number, x: number, y: number) {
  const s = 1 + ((x + y) % 4);
  return `https://webrd0${s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x=${x}&y=${y}&z=${z}`;
}

export async function getOfflineConfig(): Promise<OfflineMapConfig | null> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineMapConfig;
  } catch {
    return null;
  }
}

export async function clearOfflineMap(): Promise<void> {
  const dir = rootDir();
  if (dir) await FileSystem.deleteAsync(dir, { idempotent: true }).catch(() => {});
  await AsyncStorage.removeItem(CONFIG_KEY).catch(() => {});
}

/** 读取已缓存的 Leaflet 源码，没有则返回 null（退回 CDN） */
export async function readLeafletAssets(): Promise<{ js: string; css: string } | null> {
  const dir = rootDir();
  if (!dir) return null;
  try {
    const jsUri = `${dir}leaflet/leaflet.js`;
    const cssUri = `${dir}leaflet/leaflet.css`;
    const [jsInfo, cssInfo] = await Promise.all([
      FileSystem.getInfoAsync(jsUri),
      FileSystem.getInfoAsync(cssUri),
    ]);
    if (!jsInfo.exists || !cssInfo.exists) return null;
    const [js, css] = await Promise.all([
      FileSystem.readAsStringAsync(jsUri),
      FileSystem.readAsStringAsync(cssUri),
    ]);
    return { js, css };
  } catch {
    return null;
  }
}

/** 限制并发地跑一批任务 */
async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      await worker(item);
    }
  });
  await Promise.all(runners);
}

async function downloadFile(url: string, dest: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(dest);
  if (info.exists) return info.size ?? 0;
  const res = await FileSystem.downloadAsync(url, dest);
  const len = Number(
    res.headers['Content-Length'] ?? res.headers['content-length'] ?? 0,
  );
  if (len > 0) return len;
  const after = await FileSystem.getInfoAsync(dest);
  return after.exists ? after.size ?? 0 : 0;
}

type DownloadOptions = {
  preset: OfflinePreset;
  bbox: [number, number, number, number];
  zmin: number;
  zmax: number;
  boundaries: boolean;
  /** 已点亮/去过的城市 adcode，用于缓存城市边界 */
  cityAdcodes?: number[];
};

export async function downloadOfflineMap(
  opts: DownloadOptions,
  onProgress: (p: OfflineProgress) => void,
): Promise<OfflineMapConfig> {
  const dir = rootDir();
  if (!dir) throw new Error('当前平台不支持本地缓存');

  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  await FileSystem.deleteAsync(`${dir}tiles`, { idempotent: true }).catch(() => {});

  // 1. 底图瓦片
  const jobs: { z: number; x: number; y: number }[] = [];
  for (let z = opts.zmin; z <= opts.zmax; z++) {
    const r = tileRange(opts.bbox, z);
    for (let x = r.xMin; x <= r.xMax; x++) {
      for (let y = r.yMin; y <= r.yMax; y++) jobs.push({ z, x, y });
    }
  }

  let bytes = 0;
  let done = 0;
  const total = jobs.length;
  onProgress({ phase: 'tiles', done: 0, total });

  // 按 z 分目录，先建好
  for (let z = opts.zmin; z <= opts.zmax; z++) {
    await FileSystem.makeDirectoryAsync(`${dir}tiles/${z}`, { intermediates: true }).catch(() => {});
  }

  await runPool(jobs, 8, async (job) => {
    const dest = `${dir}tiles/${job.z}/${job.x}/${job.y}.jpg`;
    try {
      bytes += await downloadFile(tileUrl(job.z, job.x, job.y), dest);
    } catch {
      // 单张失败不影响整体
    }
    done++;
    if (done % 8 === 0 || done === total) {
      onProgress({ phase: 'tiles', done, total });
    }
  });
  onProgress({ phase: 'tiles', done: total, total });

  // 2. Leaflet 库（离线时地图框架本身也要能加载）
  onProgress({ phase: 'leaflet', done: 0, total: 1 });
  const leafletDir = `${dir}leaflet/`;
  await FileSystem.makeDirectoryAsync(leafletDir, { intermediates: true }).catch(() => {});
  for (const [name, url] of [
    ['leaflet.js', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'],
    ['leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'],
  ] as const) {
    await downloadFile(url, `${leafletDir}${name}`).catch(() => 0);
  }
  onProgress({ phase: 'leaflet', done: 1, total: 1 });

  // 3. 行政区边界（可选）
  if (opts.boundaries) {
    const bDir = `${dir}boundary/`;
    await FileSystem.makeDirectoryAsync(bDir, { intermediates: true }).catch(() => {});
    const base = 'https://geo.datav.aliyun.com/areas_v3/bound/';

    bytes += await downloadFile(`${base}100000_full.json`, `${bDir}100000_full.json`).catch(() => 0);

    // 从全国省界里拿到各省 adcode，再下载各省的城市边界
    let provAdcodes: number[] = [];
    try {
      const raw = await FileSystem.readAsStringAsync(`${bDir}100000_full.json`);
      const geo = JSON.parse(raw) as { features?: { properties?: { adcode?: number } }[] };
      provAdcodes = (geo.features ?? [])
        .map((f) => f.properties?.adcode)
        .filter((a): a is number => typeof a === 'number');
    } catch {
      provAdcodes = [];
    }

    const cityAdcodes = Array.from(new Set((opts.cityAdcodes ?? []).filter((a) => a > 0)));
    const tasks = [
      ...provAdcodes.map((a) => ({ name: `${a}_full.json`, url: `${base}${a}_full.json` })),
      ...cityAdcodes.map((a) => ({ name: `${a}.json`, url: `${base}${a}.json` })),
    ];

    let bDone = 0;
    onProgress({ phase: 'boundaries', done: 0, total: tasks.length });
    await runPool(tasks, 6, async (t) => {
      try {
        bytes += await downloadFile(t.url, `${bDir}${t.name}`);
      } catch {
        // 忽略单个边界失败
      }
      bDone++;
      if (bDone % 3 === 0 || bDone === tasks.length) {
        onProgress({ phase: 'boundaries', done: bDone, total: tasks.length });
      }
    });
  }

  const config: OfflineMapConfig = {
    preset: opts.preset,
    zmin: opts.zmin,
    zmax: opts.zmax,
    bbox: opts.bbox,
    dir,
    boundaries: opts.boundaries,
    tileCount: total,
    bytes,
    createdAt: Date.now(),
  };
  await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  onProgress({ phase: 'done', done: total, total });
  return config;
}

export function formatBytes(n: number) {
  if (!n) return '0 MB';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** 地图当前视野（供“仅当前视野”预设使用） */
let lastViewport: { bbox: [number, number, number, number]; zoom: number } | null = null;
export function setLastViewport(v: { bbox: [number, number, number, number]; zoom: number }) {
  lastViewport = v;
}
export function getLastViewport() {
  return lastViewport;
}
