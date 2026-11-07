export type Point = [number, number];

export interface PolygonGeometry {
  type: 'Polygon';
  coordinates: Point[][];
}

export interface AtlasRegion {
  id: number;
  name: string;
  name_ar: string;
  color?: string;
}

export interface AtlasOwner {
  id: string;
  name: string;
  name_ar: string;
  color: string;
}

export interface AtlasProvince {
  id: string;
  region_id: number;
  owner_id: string | null;
  controller_id: string | null;
  name: string;
  name_ar: string;
  is_sea: boolean;
  terrain: string;
  climate: string;
  population: number;
  loyalty: number;
  unrest: number;
  area_km2: number;
  geometry: PolygonGeometry;
  neighbors: string[];
  resources: string[];
  infrastructure: Record<string, unknown>;
  garrison: number;
  contested: boolean;
}

export interface MapBackground {
  dataUrl: string;
  name: string;
  opacity: number;
  bounds: {
    west: number;
    south: number;
    east: number;
    north: number;
  };
}

export interface AtlasMeta {
  name: string;
  description: string;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface AtlasProject {
  format: 'malines.atlas';
  version: '1.0.0';
  meta: AtlasMeta;
  regions: AtlasRegion[];
  owners: AtlasOwner[];
  provinces: AtlasProvince[];
  background: MapBackground | null;
}

export type Tool = 'select' | 'polygon' | 'pan';

export interface Bounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export const MALINES_RED = '#c0392b';
export const MALINES_GOLD = '#d4af37';
export const EMPTY_OWNER_COLOR = '#3a3a3a';

export const DEFAULT_REGIONS: AtlasRegion[] = Array.from({ length: 16 }, (_, index) => ({
  id: index + 1,
  name: `Region ${index + 1}`,
  name_ar: `المنطقة ${index + 1}`,
}));

export const OWNER_COLORS = [
  '#c0392b',
  '#2e86de',
  '#27ae60',
  '#d4af37',
  '#8e44ad',
  '#e67e22',
  '#16a085',
  '#c2185b',
  '#7f8c8d',
  '#f1c40f',
  '#3498db',
  '#e74c3c',
  '#1abc9c',
  '#9b59b6',
  '#95a5a6',
  '#d35400',
];

export const TERRAIN_OPTIONS = [
  { value: 'plain', label: 'سهول' },
  { value: 'coast', label: 'ساحل' },
  { value: 'hills', label: 'تلال' },
  { value: 'mountains', label: 'جبال' },
  { value: 'desert', label: 'صحراء' },
  { value: 'marsh', label: 'مستنقعات' },
  { value: 'forest', label: 'غابات' },
  { value: 'steppe', label: 'سهوب' },
  { value: 'tundra', label: 'تندرا' },
  { value: 'jungle', label: 'أدغال' },
  { value: 'urban', label: 'حضر' },
  { value: 'island', label: 'جزيرة' },
  { value: 'lake', label: 'بحيرة' },
  { value: 'river', label: 'نهر' },
  { value: 'sea', label: 'بحر' },
];

export const CLIMATE_OPTIONS = [
  { value: 'temperate', label: 'معتدل' },
  { value: 'mediterranean', label: 'متوسطي' },
  { value: 'arid', label: 'جاف' },
  { value: 'semi_arid', label: 'شبه جاف' },
  { value: 'tropical', label: 'استوائي' },
  { value: 'continental', label: 'قاري' },
  { value: 'polar', label: 'قطبي' },
  { value: 'alpine', label: 'جبلي' },
];

export function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptyProject(name = 'خريطة مالينز'): AtlasProject {
  const stamp = nowIso();
  return {
    format: 'malines.atlas',
    version: '1.0.0',
    meta: {
      name,
      description: '',
      author: '',
      createdAt: stamp,
      updatedAt: stamp,
    },
    regions: DEFAULT_REGIONS.map((region) => ({ ...region })),
    owners: [],
    provinces: [],
    background: null,
  };
}

export function makeProvinceId(existing: Set<string> = new Set()): string {
  let id = '';
  do {
    const random =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
        : Math.random().toString(36).slice(2, 12);
    id = `p_${random}`;
  } while (existing.has(id));
  return id;
}

export function makeOwnerId(existing: Set<string> = new Set()): string {
  let id = '';
  do {
    const random =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    id = `s_${random}`;
  } while (existing.has(id));
  return id;
}

export function createProvince(
  geometry: PolygonGeometry,
  existingIds: Set<string>,
  overrides: Partial<AtlasProvince> = {},
): AtlasProvince {
  return {
    id: makeProvinceId(existingIds),
    region_id: 1,
    owner_id: null,
    controller_id: null,
    name: '',
    name_ar: '',
    is_sea: false,
    terrain: 'plain',
    climate: 'temperate',
    population: 0,
    loyalty: 50,
    unrest: 0,
    area_km2: 0,
    geometry,
    neighbors: [],
    resources: [],
    infrastructure: {},
    garrison: 0,
    contested: false,
    ...overrides,
  };
}
