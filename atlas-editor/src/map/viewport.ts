import type { Bounds, Point } from '../model/types';

export interface Viewport {
  lon0: number;
  lat0: number;
  scale: number;
}

export function fitBounds(
  bounds: Bounds,
  width: number,
  height: number,
  padding = 48,
): Viewport {
  const west = Math.min(bounds.west, bounds.east);
  const east = Math.max(bounds.west, bounds.east);
  const south = Math.min(bounds.south, bounds.north);
  const north = Math.max(bounds.south, bounds.north);
  const lonSpan = Math.max(east - west, 1e-6);
  const latSpan = Math.max(north - south, 1e-6);
  const availableWidth = Math.max(width - padding * 2, 40);
  const availableHeight = Math.max(height - padding * 2, 40);
  const scale = Math.min(availableWidth / lonSpan, availableHeight / latSpan);
  return {
    scale,
    lon0: west - (width / scale - lonSpan) / 2,
    lat0: north + (height / scale - latSpan) / 2,
  };
}

export function screenToWorld(x: number, y: number, viewport: Viewport): Point {
  return [viewport.lon0 + x / viewport.scale, viewport.lat0 - y / viewport.scale];
}

export function worldToScreen(lon: number, lat: number, viewport: Viewport): Point {
  return [(lon - viewport.lon0) * viewport.scale, (viewport.lat0 - lat) * viewport.scale];
}

export function panBy(viewport: Viewport, dx: number, dy: number): Viewport {
  return {
    ...viewport,
    lon0: viewport.lon0 - dx / viewport.scale,
    lat0: viewport.lat0 + dy / viewport.scale,
  };
}

export function zoomAt(
  viewport: Viewport,
  factor: number,
  screenX: number,
  screenY: number,
  minScale = 0.05,
  maxScale = 2000,
): Viewport {
  const scale = Math.min(maxScale, Math.max(minScale, viewport.scale * factor));
  if (scale === viewport.scale) return viewport;
  const [worldLon, worldLat] = screenToWorld(screenX, screenY, viewport);
  return {
    scale,
    lon0: worldLon - screenX / scale,
    lat0: worldLat + screenY / scale,
  };
}

export function centerOnBounds(
  bounds: Bounds,
  width: number,
  height: number,
  padding = 80,
): Viewport {
  return fitBounds(bounds, width, height, padding);
}

export function visibleBounds(viewport: Viewport, width: number, height: number): Bounds {
  const [west, north] = screenToWorld(0, 0, viewport);
  const [east, south] = screenToWorld(width, height, viewport);
  return { west, south, east, north };
}
