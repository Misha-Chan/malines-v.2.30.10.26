import {
  createEmptyProject,
  makeOwnerId,
  nowIso,
  OWNER_COLORS,
  type AtlasOwner,
  type AtlasProject,
  type AtlasProvince,
  type AtlasRegion,
  type MapBackground,
  type Point,
  type PolygonGeometry,
} from './types';
import {
  closeRing,
  isValidGeometry,
  normalizeGeometry,
  polygonAreaKm2,
  roundGeometry,
  roundPoint,
} from './geo';

export interface ImportResult {
  project: AtlasProject;
  warnings: string[];
  imported: number;
  source: 'project' | 'geojson' | 'provinces';
}

export class AtlasImportError extends Error {}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asBool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') return ['true', '1', 'yes', 'نعم'].includes(value.trim().toLowerCase());
  return false;
}

function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function uniqueId(base: string, used: Set<string>): string {
  const cleaned = base.trim() || 'province';
  if (!used.has(cleaned)) {
    used.add(cleaned);
    return cleaned;
  }
  let counter = 2;
  let candidate = `${cleaned}_${counter}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${cleaned}_${counter}`;
  }
  used.add(candidate);
  return candidate;
}

function ensureRegion(
  regions: AtlasRegion[],
  id: number,
  warnings: string[],
  provinceId: string,
  inferredFromFile: boolean,
): AtlasRegion {
  const existing = regions.find((region) => region.id === id);
  if (existing) return existing;
  const region: AtlasRegion = {
    id,
    name: `Region ${id}`,
    name_ar: `المنطقة ${id}`,
  };
  regions.push(region);
  if (!inferredFromFile) {
    warnings.push(`المقاطعة ${provinceId}: لا توجد منطقة بالمعرّف ${id}، أُضيفت منطقة جديدة.`);
  }
  return region;
}

function ensureOwner(
  owners: AtlasOwner[],
  rawOwner: unknown,
  warnings: string[],
): string | null {
  if (rawOwner === null || rawOwner === undefined || rawOwner === '') return null;

  let id = '';
  let name = '';
  let nameAr = '';
  if (typeof rawOwner === 'object' && !Array.isArray(rawOwner)) {
    const obj = rawOwner as Record<string, unknown>;
    id = asString(obj.id ?? obj.state_id);
    name = asString(obj.name ?? obj.name_en ?? id);
    nameAr = asString(obj.name_ar ?? obj.nameAr ?? name);
  } else {
    id = asString(rawOwner);
    name = id;
    nameAr = id;
  }
  if (!id) return null;

  const existing = owners.find((owner) => owner.id === id);
  if (existing) return existing.id;
  const owner: AtlasOwner = {
    id,
    name: name || id,
    name_ar: nameAr || name || id,
    color: OWNER_COLORS[owners.length % OWNER_COLORS.length],
  };
  owners.push(owner);
  warnings.push(`أُضيف مالك جديد بالمعرّف ${id} تلقائياً.`);
  return owner.id;
}

function extractPolygonParts(geometry: unknown): { parts: Point[][][]; holes: boolean } {
  let parsed = geometry;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return { parts: [], holes: false };
    }
  }
  if (!parsed || typeof parsed !== 'object') return { parts: [], holes: false };
  const obj = parsed as Record<string, unknown>;
  const type = asString(obj.type);
  const coordinates = obj.coordinates;

  if (type === 'Polygon' && Array.isArray(coordinates)) {
    return { parts: [coordinates as Point[][]], holes: coordinates.length > 1 };
  }
  if (type === 'MultiPolygon' && Array.isArray(coordinates)) {
    return {
      parts: coordinates as Point[][][],
      holes: (coordinates as Point[][][]).some((polygon) => polygon.length > 1),
    };
  }

  // Some prompt outputs use a bare ring, or { rings: [...] }.
  if (Array.isArray(coordinates) && Array.isArray(coordinates[0]) && Array.isArray(coordinates[0][0])) {
    return { parts: [coordinates as Point[][]], holes: coordinates.length > 1 };
  }
  if (Array.isArray(obj.rings)) {
    return { parts: [obj.rings as Point[][]], holes: (obj.rings as Point[][]).length > 1 };
  }
  return { parts: [], holes: false };
}

function normalizeRawGeometry(part: Point[][]): PolygonGeometry | null {
  if (!Array.isArray(part) || part.length === 0) return null;
  const rings: Point[][] = [];
  for (const inputRing of part) {
    if (!Array.isArray(inputRing)) continue;
    const points = inputRing
      .filter((point) => Array.isArray(point) && point.length >= 2)
      .map((point) => [asNumber(point[0]), asNumber(point[1])] as Point)
      .filter((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]));
    if (points.length < 3) continue;
    rings.push(closeRing(points));
  }
  if (rings.length === 0) return null;
  const geometry: PolygonGeometry = {
    type: 'Polygon',
    coordinates: rings,
  };
  if (!isValidGeometry(geometry)) return null;
  return normalizeGeometry(geometry);
}

function provinceFromRaw(
  rawInput: Record<string, unknown>,
  options: {
    index: number;
    usedIds: Set<string>;
    regions: AtlasRegion[];
    owners: AtlasOwner[];
    warnings: string[];
    defaultRegionId: number;
    inferredRegion: boolean;
  },
): AtlasProvince[] {
  const { index, usedIds, regions, owners, warnings, defaultRegionId, inferredRegion } = options;

  let raw = { ...rawInput };
  if (raw.properties && typeof raw.properties === 'object') {
    raw = { ...(raw.properties as Record<string, unknown>), geometry: raw.geometry };
  }

  const geometryValue = raw.geometry ?? raw.polygon ?? raw.coordinates;
  const extracted = extractPolygonParts(geometryValue);
  if (extracted.parts.length === 0) {
    warnings.push(`تم تجاهل عنصر رقم ${index + 1}: لا توجد هندسة Polygon صالحة.`);
    return [];
  }

  const baseId = asString(raw.id ?? raw.province_id ?? raw.provinceId ?? `p_import_${index + 1}`);
  let regionId = asNumber(raw.region_id ?? raw.regionId ?? raw.region, defaultRegionId);
  if (!Number.isFinite(regionId)) regionId = defaultRegionId;
  const region = ensureRegion(regions, regionId, warnings, baseId, inferredRegion);
  regionId = region.id;

  const terrain = asString(raw.terrain ?? raw.terrain_type ?? '', '');
  const isSea = asBool(raw.sea ?? raw.is_sea ?? raw.isSea ?? false) || terrain === 'sea';
  const ownerId = ensureOwner(owners, raw.owner ?? raw.owner_id ?? raw.ownerId ?? null, warnings);
  const controllerId = ensureOwner(
    owners,
    raw.controller ?? raw.controller_id ?? raw.controllerId ?? null,
    warnings,
  );

  const result: AtlasProvince[] = [];
  extracted.parts.forEach((part, partIndex) => {
    const geometry = normalizeRawGeometry(part);
    if (!geometry) {
      warnings.push(`تم تجاهل جزء من العنصر ${baseId}: الحلقة الخارجية غير صالحة.`);
      return;
    }
    const requestedId = extracted.parts.length > 1 ? `${baseId}_${partIndex + 1}` : baseId;
    const id = uniqueId(requestedId, usedIds);
    if (id !== requestedId) {
      warnings.push(`تم تعديل المعرّف المكرر ${requestedId} إلى ${id}.`);
    }
    const ring = geometry.coordinates[0];
    const area = asNumber(raw.area_km2 ?? raw.areaKm2, 0) || polygonAreaKm2(ring);
    const province: AtlasProvince = {
      id,
      region_id: regionId,
      owner_id: ownerId,
      controller_id: controllerId,
      name: asString(raw.name ?? raw.name_en ?? raw.nameEn ?? ''),
      name_ar: asString(raw.name_ar ?? raw.nameAr ?? raw.name ?? ''),
      is_sea: isSea,
      terrain: terrain || (isSea ? 'sea' : 'plain'),
      climate: asString(raw.climate ?? raw.climate_type ?? 'temperate', 'temperate'),
      population: Math.max(0, Math.round(asNumber(raw.population, 0))),
      loyalty: Math.max(0, Math.min(100, asNumber(raw.loyalty, 50))),
      unrest: Math.max(0, Math.min(100, asNumber(raw.unrest, 0))),
      area_km2: Math.max(0, area),
      geometry,
      neighbors: asStringArray(raw.neighbors),
      resources: asStringArray(raw.resources),
      infrastructure: asObject(raw.infrastructure),
      garrison: Math.max(0, Math.round(asNumber(raw.garrison, 0))),
      contested: asBool(raw.contested),
    };
    result.push(province);
  });

  return result;
}

function parseBackground(raw: unknown): MapBackground | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const dataUrl = asString(obj.dataUrl);
  const bounds = obj.bounds as Record<string, unknown> | undefined;
  if (!dataUrl.startsWith('data:image/') || !bounds) return null;
  const west = asNumber(bounds.west, -180);
  const south = asNumber(bounds.south, -85);
  const east = asNumber(bounds.east, 180);
  const north = asNumber(bounds.north, 85);
  if (!(east > west && north > south)) return null;
  return {
    dataUrl,
    name: asString(obj.name, 'خلفية الخريطة'),
    opacity: Math.max(0.05, Math.min(1, asNumber(obj.opacity, 0.55))),
    bounds: { west, south, east, north },
  };
}

function inferDefaultRegion(fileName: string | undefined): number {
  if (!fileName) return 1;
  const match = /region[_\s-]*(\d+)/i.exec(fileName);
  if (!match) return 1;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

export function parseAtlasFile(text: string, fileName?: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AtlasImportError('الملف ليس JSON صالحاً. تحقق من صياغة الملف.');
  }

  const warnings: string[] = [];
  const defaultRegionId = inferDefaultRegion(fileName);
  const inferredRegion = Boolean(fileName && /region[_\s-]*\d+/i.test(fileName));

  const parseList = (
    list: unknown[],
    baseProject: AtlasProject,
    source: 'project' | 'geojson' | 'provinces',
  ): ImportResult => {
    const usedIds = new Set<string>();
    const regions = baseProject.regions;
    const owners = baseProject.owners;
    const provinces: AtlasProvince[] = [];
    list.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        warnings.push(`تم تجاهل عنصر رقم ${index + 1}: ليس كائناً.`);
        return;
      }
      provinces.push(
        ...provinceFromRaw(item as Record<string, unknown>, {
          index,
          usedIds,
          regions,
          owners,
          warnings,
          defaultRegionId,
          inferredRegion,
        }),
      );
    });
    if (provinces.length === 0 && list.length > 0) {
      throw new AtlasImportError('لم يتم العثور على أي مقاطعة صالحة في الملف.');
    }
    return {
      project: {
        ...baseProject,
        regions,
        owners,
        provinces,
        meta: { ...baseProject.meta, updatedAt: nowIso() },
      },
      warnings,
      imported: provinces.length,
      source,
    };
  };

  if (Array.isArray(parsed)) {
    const base = createEmptyProject(fileName?.replace(/\.[^.]+$/, '') || 'خريطة مستوردة');
    return parseList(parsed, base, 'provinces');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new AtlasImportError('بنية الملف غير مدعومة.');
  }

  const obj = parsed as Record<string, unknown>;

  if (Array.isArray(obj.features)) {
    const base = createEmptyProject(fileName?.replace(/\.[^.]+$/, '') || 'خريطة مستوردة');
    return parseList(obj.features, base, 'geojson');
  }

  if (obj.format === 'malines.atlas' || Array.isArray(obj.provinces)) {
    const base = createEmptyProject(asString((obj.meta as Record<string, unknown> | undefined)?.name, 'خريطة مستوردة'));
    if (obj.meta && typeof obj.meta === 'object') {
      const meta = obj.meta as Record<string, unknown>;
      base.meta = {
        ...base.meta,
        name: asString(meta.name, base.meta.name),
        description: asString(meta.description, ''),
        author: asString(meta.author, ''),
        createdAt: asString(meta.createdAt, base.meta.createdAt),
        updatedAt: nowIso(),
      };
    }

    if (Array.isArray(obj.regions)) {
      const importedRegions: AtlasRegion[] = [];
      for (const regionRaw of obj.regions) {
        if (!regionRaw || typeof regionRaw !== 'object') continue;
        const region = regionRaw as Record<string, unknown>;
        const id = asNumber(region.id, NaN);
        if (!Number.isFinite(id)) continue;
        importedRegions.push({
          id,
          name: asString(region.name, `Region ${id}`),
          name_ar: asString(region.name_ar ?? region.nameAr, `المنطقة ${id}`),
          color: asString(region.color, '') || undefined,
        });
      }
      if (importedRegions.length > 0) base.regions = importedRegions;
    }

    if (Array.isArray(obj.owners)) {
      base.owners = obj.owners
        .filter((ownerRaw): ownerRaw is Record<string, unknown> => Boolean(ownerRaw && typeof ownerRaw === 'object'))
        .map((ownerRaw, index) => {
          const id = asString(ownerRaw.id, `s_import_${index + 1}`);
          return {
            id,
            name: asString(ownerRaw.name, id),
            name_ar: asString(ownerRaw.name_ar ?? ownerRaw.nameAr, asString(ownerRaw.name, id)),
            color: asString(ownerRaw.color, OWNER_COLORS[index % OWNER_COLORS.length]),
          };
        });
    }

    base.background = parseBackground(obj.background);
    const list = Array.isArray(obj.provinces) ? obj.provinces : [];
    return parseList(list, base, 'project');
  }

  throw new AtlasImportError('لم أتعرّف على الملف. المدعوم: مشروع Malines Atlas أو GeoJSON FeatureCollection أو مصفوفة مقاطعات.');
}

export function exportProjectJson(project: AtlasProject): string {
  const copy: AtlasProject = {
    ...project,
    meta: { ...project.meta, updatedAt: nowIso() },
    provinces: project.provinces.map((province) => ({
      ...province,
      geometry: roundGeometry(province.geometry, 6),
    })),
  };
  return JSON.stringify(copy, null, 2);
}

export function exportGeoJSON(project: AtlasProject): string {
  const features = [...project.provinces]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((province) => ({
      type: 'Feature' as const,
      properties: {
        id: province.id,
        name: province.name,
        name_ar: province.name_ar,
        owner: province.owner_id,
        sea: province.is_sea,
        population: province.population,
        terrain: province.terrain,
        climate: province.climate,
        region_id: province.region_id,
      },
      geometry: {
        type: 'Polygon' as const,
        coordinates: province.geometry.coordinates.map((ring) =>
          ring.map((point) => roundPoint(point, 6)),
        ),
      },
    }));
  return JSON.stringify({ type: 'FeatureCollection', features }, null, 1);
}

export function safeFileStem(project: AtlasProject): string {
  const raw = project.meta.name.trim() || 'malines-atlas';
  const cleaned = raw.replace(/[/\\:*?"<>|]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-');
  return cleaned.replace(/^-|-$/g, '') || 'malines-atlas';
}

export function createOwnerForProject(project: AtlasProject, nameAr: string, name = ''): AtlasOwner {
  const id = makeOwnerId(new Set(project.owners.map((owner) => owner.id)));
  return {
    id,
    name: name || nameAr || id,
    name_ar: nameAr || name || id,
    color: OWNER_COLORS[project.owners.length % OWNER_COLORS.length],
  };
}
