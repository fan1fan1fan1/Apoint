/** 足迹类型 */
export type VisitType = 'travel' | 'live' | 'business' | 'transit';

export const VISIT_TYPE_LABEL: Record<VisitType, string> = {
  travel: '旅游',
  live: '居住',
  business: '出差',
  transit: '途经',
};

/** 足迹类型对应颜色（地图标记） */
export const VISIT_TYPE_COLOR: Record<VisitType, string> = {
  travel: '#F59E0B',
  live: '#10B981',
  business: '#6366F1',
  transit: '#94A3B8',
};

/** 景点标注：去过的地方内的具体景点 */
export type Attraction = {
  id: string;
  name: string;
  notes: string;
  images: string[];
};

/** 一次足迹记录：去过的城市 + 详细信息 */
export type Visit = {
  id: string;
  userId: string;
  cityId: string;
  cityName: string;
  country: string;
  /** 中国城市所属省份 */
  province?: string;
  lat: number;
  lng: number;
  /** YYYY-MM-DD */
  date: string;
  endDate?: string;
  /** 足迹类型 */
  type: VisitType;
  /** 标签 */
  tags: string[];
  /** 大致花费（元） */
  cost?: number;
  companions: string;
  notes: string;
  images: string[];
  attractions: Attraction[];
  createdAt: number;
  updatedAt: number;
};

/** 想去的城市（愿望清单） */
export type WishCity = {
  id: string;
  userId: string;
  cityId: string;
  cityName: string;
  country: string;
  province?: string;
  lat: number;
  lng: number;
  reason?: string;
  createdAt: number;
};

/** 用户账号（本地存储） */
export type User = {
  id: string;
  username: string;
  password: string;
  createdAt: number;
};

/** 城市数据 */
export type City = {
  id: string;
  name: string;
  country: string;
  /** 中国城市所属省份/直辖市 */
  province?: string;
  /** 中国行政区码（用于加载行政边界） */
  adcode?: number;
  lat: number;
  lng: number;
};
