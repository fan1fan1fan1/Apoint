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
  lat: number;
  lng: number;
  /** YYYY-MM-DD */
  date: string;
  endDate?: string;
  companions: string;
  notes: string;
  images: string[];
  attractions: Attraction[];
  createdAt: number;
  updatedAt: number;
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
