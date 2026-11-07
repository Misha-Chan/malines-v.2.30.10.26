import type {
  AtlasProject,
  AtlasProvince,
  Bounds,
  Point,
  PolygonGeometry,
} from './types';

const EPSILON = 1e-10;

export function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
}

export function dedupeConsecutive(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (!previous || !samePoint(previous, point)) result.push(point);
  }
  return result;
}

export function openRing(points: Point[]): Point[] {
  if (points.length > 1 && samePoint(points[0], points[points.length - 1])) {
    return points.slice(0, -1);
  }
  return points;
}

export function closeRing(points: Point[]): Point[] {
  const ring = openRing(points);
  if (ring.length === 0) return ring;
  return [...ring, [ring[0][0], ring[0][1]]];
}

export function normalizeGeometry(geometry: PolygonGeometry): PolygonGeometry {
  const rawRings = geometry?.coordinates ?? [];
  const rings = rawRings
    .map((ring) => closeRing(dedupeConsecutive(openRing(ring ?? []))))
    .filter((ring) => ring.length >= 4);
  return {
    type: 'Polygon',
    coordinates: rings.length > 0 ? rings : [[]],
  };
}

export function isValidGeometry(geometry: PolygonGeometry | null | undefined): boolean {
  const rings = geometry?.coordinates ?? [];
  if (rings.length === 0) return false;
  return rings.every((ring) => {
    const open = openRing(ring ?? []);
    return (
      open.length >= 3 &&
      open.every((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]))
    );
  });
}

export function boundsOfPoints(points: Point[]): Bounds | null {
  if (points.length === 0) return null;
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lon, lat] of points) {
    if (lon < west) west = lon;
    if (lon > east) east = lon;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  return { west, south, east, north };
}

export function boundsOfProvince(province: AtlasProvince): Bounds | null {
  return boundsOfPoints(province.geometry.coordinates[0] ?? []);
}

export function boundsOfProvinces(provinces: AtlasProvince[]): Bounds | null {
  let bounds: Bounds | null = null;
  for (const province of provinces) {
    const next = boundsOfProvince(province);
    if (!next) continue;
    if (!bounds) {
      bounds = { ...next };
    } else {
      bounds.west = Math.min(bounds.west, next.west);
      bounds.south = Math.min(bounds.south, next.south);
      bounds.east = Math.max(bounds.east, next.east);
      bounds.north = Math.max(bounds.north, next.north);
    }
  }
  return bounds;
}

export function boundsOfProject(project: AtlasProject): Bounds {
  const provinceBounds = boundsOfProvinces(project.provinces);
  if (provinceBounds) return provinceBounds;
  if (project.background) {
    const { west, south, east, north } = project.background.bounds;
    return { west, south, east, north };
  }
  return { west: -180, south: -85, east: 180, north: 85 };
}

export function pointInRing(point: Point, ringInput: Point[]): boolean {
  const ring = openRing(ringInput);
  if (ring.length < 3) return false;
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function pointInProvince(point: Point, province: AtlasProvince): boolean {
  const rings = province.geometry.coordinates;
  if (!pointInRing(point, rings[0] ?? [])) return false;
  for (let index = 1; index < rings.length; index += 1) {
    if (pointInRing(point, rings[index] ?? [])) return false;
  }
  return true;
}

export function ringCentroid(ringInput: Point[]): Point {
  const ring = openRing(ringInput);
  if (ring.length === 0) return [0, 0];
  if (ring.length < 3) {
    const sum = ring.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]] as Point, [0, 0]);
    return [sum[0] / ring.length, sum[1] / ring.length];
  }

  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    const cross = x0 * y1 - x1 * y0;
    twiceArea += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(twiceArea) < EPSILON) {
    const sum = ring.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]] as Point, [0, 0]);
    return [sum[0] / ring.length, sum[1] / ring.length];
  }
  const factor = 1 / (3 * twiceArea);
  return [cx * factor, cy * factor];
}

export function provinceCentroid(province: AtlasProvince): Point {
  return ringCentroid(province.geometry.coordinates[0] ?? []);
}

/** Approximate area in km² using a local equirectangular projection. */
export function polygonAreaKm2(ringInput: Point[]): number {
  const ring = openRing(ringInput);
  if (ring.length < 3) return 0;
  const centroid = ringCentroid(ring);
  const lat0 = (centroid[1] * Math.PI) / 180;
  const metersPerLon = 111_320 * Math.cos(lat0);
  const metersPerLat = 110_574;
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const x0 = (ring[j][0] - centroid[0]) * metersPerLon;
    const y0 = (ring[j][1] - centroid[1]) * metersPerLat;
    const x1 = (ring[i][0] - centroid[0]) * metersPerLon;
    const y1 = (ring[i][1] - centroid[1]) * metersPerLat;
    area += x0 * y1 - x1 * y0;
  }
  return Math.abs(area / 2) / 1_000_000;
}

function orientation(a: Point, b: Point, c: Point): number {
  const value = (b[1] - a[1]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[1] - b[1]);
  if (Math.abs(value) < EPSILON) return 0;
  return value > 0 ? 1 : 2;
}

function onSegment(a: Point, b: Point, c: Point): boolean {
  return (
    b[0] <= Math.max(a[0], c[0]) + EPSILON &&
    b[0] >= Math.min(a[0], c[0]) - EPSILON &&
    b[1] <= Math.max(a[1], c[1]) + EPSILON &&
    b[1] >= Math.min(a[1], c[1]) - EPSILON
  );
}

export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a, c, b)) return true;
  if (o2 === 0 && onSegment(a, d, b)) return true;
  if (o3 === 0 && onSegment(c, a, d)) return true;
  if (o4 === 0 && onSegment(c, b, d)) return true;
  return false;
}

export function ringSelfIntersects(ringInput: Point[]): boolean {
  const ring = openRing(ringInput);
  const count = ring.length;
  if (count < 4) return false;
  for (let i = 0; i < count; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % count];
    for (let j = i + 1; j < count; j++) {
      const c = ring[j];
      const d = ring[(j + 1) % count];
      if (i === j) continue;
      if ((i + 1) % count === j || (j + 1) % count === i) continue;
      if (segmentsIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

export function roundPoint(point: Point, precision = 6): Point {
  const factor = 10 ** precision;
  return [Math.round(point[0] * factor) / factor, Math.round(point[1] * factor) / factor];
}

export function roundGeometry(geometry: PolygonGeometry, precision = 6): PolygonGeometry {
  return {
    type: 'Polygon',
    coordinates: geometry.coordinates.map((ring) => ring.map((point) => roundPoint(point, precision))),
  };
}

export function projectStats(project: AtlasProject) {
  const land = project.provinces.filter((province) => !province.is_sea);
  const sea = project.provinces.filter((province) => province.is_sea);
  return {
    provinces: project.provinces.length,
    land: land.length,
    sea: sea.length,
    regions: project.regions.length,
    owners: project.owners.length,
    population: land.reduce((sum, province) => sum + province.population, 0),
    areaKm2: land.reduce((sum, province) => sum + province.area_km2, 0),
  };
}
