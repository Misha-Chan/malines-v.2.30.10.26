import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Crosshair, Maximize, Minus, Plus } from 'lucide-react';
import type {
  AtlasProject,
  AtlasProvince,
  Bounds,
  Point,
  PolygonGeometry,
  Tool,
} from '../model/types';
import { MALINES_GOLD, MALINES_RED } from '../model/types';
import {
  boundsOfProvince,
  boundsOfProject,
  closeRing,
  dedupeConsecutive,
  normalizeGeometry,
  openRing,
  pointInProvince,
  provinceCentroid,
  ringSelfIntersects,
} from '../model/geo';
import {
  fitBounds,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
  type Viewport,
} from '../map/viewport';

interface MapCanvasProps {
  project: AtlasProject;
  selectedId: string | null;
  tool: Tool;
  showLabels: boolean;
  showGrid: boolean;
  showSea: boolean;
  fitSignal: number;
  focusSignal: { id: string; nonce: number } | null;
  onSelect: (id: string | null) => void;
  onCreateProvince: (geometry: PolygonGeometry) => void;
  onUpdateGeometry: (id: string, geometry: PolygonGeometry) => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
  onCursor: (lon: number, lat: number) => void;
  onZoom: (scale: number) => void;
  onToolChange: (tool: Tool) => void;
}

interface Size {
  width: number;
  height: number;
}

interface DragState {
  type: 'pan' | 'vertex';
  pointerId: number;
  lastX: number;
  lastY: number;
  provinceId?: string;
  vertexIndex?: number;
}

const OWNER_FALLBACK = '#343434';

function ownerColor(project: AtlasProject, ownerId: string | null): string {
  if (!ownerId) return OWNER_FALLBACK;
  return project.owners.find((owner) => owner.id === ownerId)?.color ?? OWNER_FALLBACK;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function inBounds(point: Point, bounds: Bounds): boolean {
  return (
    point[0] >= bounds.west &&
    point[0] <= bounds.east &&
    point[1] >= bounds.south &&
    point[1] <= bounds.north
  );
}

export function MapCanvas({
  project,
  selectedId,
  tool,
  showLabels,
  showGrid,
  showSea,
  fitSignal,
  focusSignal,
  onSelect,
  onCreateProvince,
  onUpdateGeometry,
  onBeginEdit,
  onEndEdit,
  onCursor,
  onZoom,
  onToolChange,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [viewport, setViewport] = useState<Viewport>({ lon0: -180, lat0: 85, scale: 2 });
  const [draftPoints, setDraftPoints] = useState<Point[]>([]);
  const [cursorWorld, setCursorWorld] = useState<Point | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [imageVersion, setImageVersion] = useState(0);
  const [fontVersion, setFontVersion] = useState(0);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const spaceRef = useRef(false);
  const boundsCacheRef = useRef(new WeakMap<AtlasProvince, Bounds | null>());
  const lastCursorSentRef = useRef(0);
  const viewportRef = useRef(viewport);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  const selectedProvince = useMemo(
    () => project.provinces.find((province) => province.id === selectedId) ?? null,
    [project.provinces, selectedId],
  );

  const getProvinceBounds = useCallback((province: AtlasProvince): Bounds | null => {
    const cache = boundsCacheRef.current;
    if (cache.has(province)) return cache.get(province) ?? null;
    const bounds = boundsOfProvince(province);
    cache.set(province, bounds);
    return bounds;
  }, []);

  const hitTest = useCallback(
    (point: Point): AtlasProvince | null => {
      for (let index = project.provinces.length - 1; index >= 0; index -= 1) {
        const province = project.provinces[index];
        const bounds = getProvinceBounds(province);
        if (!bounds || !inBounds(point, bounds)) continue;
        if (pointInProvince(point, province)) return province;
      }
      return null;
    },
    [project.provinces, getProvinceBounds],
  );

  const fitToProject = useCallback(() => {
    if (!size.width || !size.height) return;
    const next = fitBounds(boundsOfProject(project), size.width, size.height, 56);
    viewportRef.current = next;
    setViewport(next);
    onZoom(next.scale);
  }, [project, size, onZoom]);

  const zoomBy = useCallback(
    (factor: number, centerX?: number, centerY?: number) => {
      const x = centerX ?? size.width / 2;
      const y = centerY ?? size.height / 2;
      const next = zoomAt(viewportRef.current, factor, x, y);
      viewportRef.current = next;
      setViewport(next);
      onZoom(next.scale);
    },
    [size.width, size.height, onZoom],
  );

  useEffect(() => {
    if (!size.width || !size.height) return;
    fitToProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitSignal, size.width, size.height]);

  useEffect(() => {
    if (!focusSignal || !size.width || !size.height) return;
    const province = project.provinces.find((item) => item.id === focusSignal.id);
    if (!province) return;
    const bounds = getProvinceBounds(province);
    if (!bounds) return;
    const next = fitBounds(bounds, size.width, size.height, 140);
    viewportRef.current = next;
    setViewport(next);
    onZoom(next.scale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSignal?.nonce]);

  useEffect(() => {
    setDraftPoints([]);
    setCursorWorld(null);
  }, [fitSignal, project.meta.createdAt]);

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setSize({
        width: Math.max(1, Math.round(entry.contentRect.width)),
        height: Math.max(1, Math.round(entry.contentRect.height)),
      });
    });
    observer.observe(element);
    setSize({
      width: Math.max(1, element.clientWidth),
      height: Math.max(1, element.clientHeight),
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const background = project.background;
    if (!background?.dataUrl) {
      imageRef.current = null;
      return;
    }
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setImageVersion((value) => value + 1);
    };
    image.onerror = () => {
      imageRef.current = null;
    };
    image.src = background.dataUrl;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [project.background?.dataUrl]);

  useEffect(() => {
    let cancelled = false;
    void document.fonts
      .load('600 12px Cairo')
      .then(() => {
        if (!cancelled) setFontVersion((value) => value + 1);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.width || !size.height) return;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    const pixelWidth = Math.round(size.width * dpr);
    const pixelHeight = Math.round(size.height * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = '#070b10';
    ctx.fillRect(0, 0, size.width, size.height);

    const width = size.width;
    const height = size.height;
    const view = viewport;
    const toScreen = (lon: number, lat: number) => worldToScreen(lon, lat, view);

    const background = project.background;
    if (background && imageRef.current) {
      const [x0, y0] = toScreen(background.bounds.west, background.bounds.north);
      const [x1, y1] = toScreen(background.bounds.east, background.bounds.south);
      ctx.save();
      ctx.globalAlpha = background.opacity;
      ctx.drawImage(imageRef.current, x0, y0, x1 - x0, y1 - y0);
      ctx.restore();
    }

    if (showGrid) {
      const step = view.scale > 80 ? 1 : view.scale > 25 ? 5 : view.scale > 8 ? 10 : 30;
      const west = view.lon0;
      const east = view.lon0 + width / view.scale;
      const north = view.lat0;
      const south = view.lat0 - height / view.scale;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.font = '10px Cairo, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let lon = Math.ceil(west / step) * step; lon <= east; lon += step) {
        const x = (lon - view.lon0) * view.scale;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
        if (x > 28 && x < width - 20) ctx.fillText(`${lon}°`, x + 3, 6);
      }
      for (let lat = Math.ceil(south / step) * step; lat <= north; lat += step) {
        const y = (view.lat0 - lat) * view.scale;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        if (lat >= -90 && lat <= 90 && y > 16 && y < height - 14) {
          ctx.fillText(`${lat}°`, 5, y + 2);
        }
      }
      ctx.restore();
    }

    const viewBounds = {
      west: view.lon0,
      east: view.lon0 + width / view.scale,
      south: view.lat0 - height / view.scale,
      north: view.lat0,
    };

    const drawProvincePath = (province: AtlasProvince): Path2D | null => {
      const rings = province.geometry.coordinates;
      if (!rings.length || (rings[0]?.length ?? 0) < 3) return null;
      const path = new Path2D();
      for (const ring of rings) {
        if (ring.length < 3) continue;
        ring.forEach((point, index) => {
          const [x, y] = toScreen(point[0], point[1]);
          if (index === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        });
        path.closePath();
      }
      return path;
    };

    if (showSea) {
      for (const province of project.provinces) {
        if (!province.is_sea) continue;
        const bounds = getProvinceBounds(province);
        if (!bounds) continue;
        if (
          bounds.east < viewBounds.west ||
          bounds.west > viewBounds.east ||
          bounds.north < viewBounds.south ||
          bounds.south > viewBounds.north
        ) {
          continue;
        }
        const path = drawProvincePath(province);
        if (!path) continue;
        ctx.fillStyle = '#0b1a2b';
        ctx.fill(path, 'evenodd');
        ctx.strokeStyle = '#1f3b57';
        ctx.lineWidth = Math.max(0.6, Math.min(1.2, view.scale / 30));
        ctx.stroke(path);
      }
    }

    for (const province of project.provinces) {
      if (province.is_sea) continue;
      const bounds = getProvinceBounds(province);
      if (!bounds) continue;
      if (
        bounds.east < viewBounds.west ||
        bounds.west > viewBounds.east ||
        bounds.north < viewBounds.south ||
        bounds.south > viewBounds.north
      ) {
        continue;
      }
      const path = drawProvincePath(province);
      if (!path) continue;
      const isSelected = province.id === selectedId;
      const isHovered = province.id === hoverId;
      ctx.save();
      ctx.fillStyle = ownerColor(project, province.owner_id);
      ctx.globalAlpha = isSelected ? 0.88 : 0.6;
      ctx.fill(path, 'evenodd');
      ctx.restore();
      if (isSelected) {
        ctx.save();
        ctx.fillStyle = 'rgba(192,57,43,0.22)';
        ctx.fill(path, 'evenodd');
        ctx.strokeStyle = MALINES_RED;
        ctx.lineWidth = 2.4;
        ctx.stroke(path);
        ctx.restore();
      } else if (isHovered) {
        ctx.save();
        ctx.strokeStyle = 'rgba(212,175,55,0.9)';
        ctx.lineWidth = 1.8;
        ctx.stroke(path);
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(212,175,55,0.42)';
        ctx.lineWidth = Math.max(0.5, Math.min(1.1, view.scale / 28));
        ctx.stroke(path);
        ctx.restore();
      }
    }

    if (showLabels) {
      ctx.save();
      ctx.font = '600 11px Cairo, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const province of project.provinces) {
        const show =
          province.id === selectedId ||
          view.scale > 12 ||
          (!province.is_sea && province.population > 150_000);
        if (!show) continue;
        const bounds = getProvinceBounds(province);
        if (!bounds) continue;
        if (
          bounds.east < viewBounds.west ||
          bounds.west > viewBounds.east ||
          bounds.north < viewBounds.south ||
          bounds.south > viewBounds.north
        ) {
          continue;
        }
        const label = province.name_ar.trim() || province.name.trim();
        if (!label) continue;
        const [lon, lat] = provinceCentroid(province);
        const [x, y] = toScreen(lon, lat);
        if (x < -40 || x > width + 40 || y < -20 || y > height + 20) continue;
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = province.is_sea ? 'rgba(126,175,220,0.85)' : 'rgba(255,255,255,0.92)';
        ctx.fillText(label, x, y);
      }
      ctx.restore();
    }

    if (selectedProvince && tool === 'select') {
      const ring = openRing(selectedProvince.geometry.coordinates[0] ?? []);
      ctx.save();
      for (const point of ring) {
        const [x, y] = toScreen(point[0], point[1]);
        if (x < -12 || x > width + 12 || y < -12 || y > height + 12) continue;
        ctx.beginPath();
        ctx.arc(x, y, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = '#f4efe2';
        ctx.fill();
        ctx.strokeStyle = MALINES_RED;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    if (tool === 'polygon' && draftPoints.length > 0) {
      const screenPoints = draftPoints.map(([lon, lat]) => toScreen(lon, lat));
      ctx.save();
      ctx.strokeStyle = MALINES_GOLD;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      screenPoints.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (cursorWorld) {
        const [cx, cy] = toScreen(cursorWorld[0], cursorWorld[1]);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (screenPoints.length >= 2) {
        ctx.beginPath();
        screenPoints.forEach(([x, y], index) => {
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        if (cursorWorld) {
          const [cx, cy] = toScreen(cursorWorld[0], cursorWorld[1]);
          ctx.lineTo(cx, cy);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(212,175,55,0.08)';
        ctx.fill();
      }
      for (let index = 0; index < screenPoints.length; index += 1) {
        const [x, y] = screenPoints[index];
        ctx.beginPath();
        ctx.arc(x, y, index === 0 ? 6 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = index === 0 ? MALINES_RED : MALINES_GOLD;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
    // fontVersion and imageVersion are intentional redraw triggers.
    void fontVersion;
    void imageVersion;
  }, [
    project,
    selectedId,
    selectedProvince,
    tool,
    showLabels,
    showGrid,
    showSea,
    viewport,
    size,
    draftPoints,
    cursorWorld,
    hoverId,
    imageVersion,
    fontVersion,
    getProvinceBounds,
  ]);

  const finishDraft = useCallback(() => {
    const points = dedupeConsecutive(openRing(draftPoints));
    if (points.length < 3) {
      setDraftPoints([]);
      setCursorWorld(null);
      return;
    }
    const ring = closeRing(points);
    if (ringSelfIntersects(ring)) {
      window.alert('حدود المضلّع تتقاطع مع نفسها. اضغط Backspace لحذف آخر نقطة ثم صحّح الرسم.');
      return;
    }
    const geometry = normalizeGeometry({ type: 'Polygon', coordinates: [ring] });
    onCreateProvince(geometry);
    setDraftPoints([]);
    setCursorWorld(null);
    onToolChange('select');
  }, [draftPoints, onCreateProvince, onToolChange]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.code === 'Space') {
        spaceRef.current = true;
        event.preventDefault();
      }
      if (tool === 'polygon') {
        if (event.key === 'Enter') {
          event.preventDefault();
          finishDraft();
        } else if (event.key === 'Escape') {
          setDraftPoints([]);
          setCursorWorld(null);
        } else if (event.key === 'Backspace' && draftPoints.length > 0) {
          event.preventDefault();
          setDraftPoints((points) => points.slice(0, -1));
        }
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') spaceRef.current = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [tool, finishDraft, draftPoints.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const factor = event.deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomBy(factor, event.clientX - rect.left, event.clientY - rect.top);
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [zoomBy]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = event.clientX - rect.left;
    const screenY = event.clientY - rect.top;
    const world = screenToWorld(screenX, screenY, viewportRef.current);

    if (event.button === 1 || tool === 'pan' || spaceRef.current) {
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      dragRef.current = {
        type: 'pan',
        pointerId: event.pointerId,
        lastX: screenX,
        lastY: screenY,
      };
      return;
    }

    if (event.button !== 0) return;

    if (tool === 'polygon') {
      if (draftPoints.length >= 3) {
        const first = worldToScreen(draftPoints[0][0], draftPoints[0][1], viewportRef.current);
        if (Math.hypot(first[0] - screenX, first[1] - screenY) < 12) {
          finishDraft();
          return;
        }
      }
      setDraftPoints((points) => [...points, world]);
      setCursorWorld(world);
      return;
    }

    if (tool === 'select') {
      const selected = project.provinces.find((province) => province.id === selectedId);
      if (selected) {
        const ring = openRing(selected.geometry.coordinates[0] ?? []);
        for (let index = 0; index < ring.length; index += 1) {
          const [x, y] = worldToScreen(ring[index][0], ring[index][1], viewportRef.current);
          if (Math.hypot(x - screenX, y - screenY) <= 9) {
            onBeginEdit();
            canvas.setPointerCapture(event.pointerId);
            dragRef.current = {
              type: 'vertex',
              pointerId: event.pointerId,
              lastX: screenX,
              lastY: screenY,
              provinceId: selected.id,
              vertexIndex: index,
            };
            return;
          }
        }
      }

      const hit = hitTest(world);
      onSelect(hit?.id ?? null);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = event.clientX - rect.left;
    const screenY = event.clientY - rect.top;
    const world = screenToWorld(screenX, screenY, viewportRef.current);

    const now = performance.now();
    if (now - lastCursorSentRef.current > 28) {
      lastCursorSentRef.current = now;
      onCursor(world[0], world[1]);
    }

    const drag = dragRef.current;
    if (drag) {
      if (drag.type === 'pan') {
        const dx = screenX - drag.lastX;
        const dy = screenY - drag.lastY;
        drag.lastX = screenX;
        drag.lastY = screenY;
        setViewport((current) => panBy(current, dx, dy));
      } else if (drag.type === 'vertex' && drag.provinceId && drag.vertexIndex !== undefined) {
        const province = project.provinces.find((item) => item.id === drag.provinceId);
        if (province) {
          const coordinates = province.geometry.coordinates.map((ring) => [...ring]);
          const ring = coordinates[0] ?? [];
          if (ring.length >= 4) {
            const index = Math.min(drag.vertexIndex, ring.length - 2);
            ring[index] = [world[0], world[1]];
            if (index === 0) ring[ring.length - 1] = [world[0], world[1]];
            onUpdateGeometry(province.id, {
              type: 'Polygon',
              coordinates,
            });
          }
        }
      }
      return;
    }

    if (tool === 'polygon') {
      setCursorWorld(world);
      return;
    }

    if (tool === 'select') {
      const hit = hitTest(world);
      setHoverId((current) => (current === (hit?.id ?? null) ? current : hit?.id ?? null));
    } else {
      setHoverId(null);
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.type === 'vertex') onEndEdit();
    dragRef.current = null;
    if (canvasRef.current?.hasPointerCapture(event.pointerId)) {
      canvasRef.current.releasePointerCapture(event.pointerId);
    }
  };

  const handleDoubleClick = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = event.clientX - rect.left;
    const screenY = event.clientY - rect.top;

    if (tool === 'polygon') {
      finishDraft();
      return;
    }

    if (tool === 'select' && selectedProvince) {
      const ring = openRing(selectedProvince.geometry.coordinates[0] ?? []);
      if (ring.length < 3) return;
      let bestIndex = -1;
      let bestDistance = Infinity;
      for (let index = 0; index < ring.length; index += 1) {
        const a = worldToScreen(ring[index][0], ring[index][1], viewportRef.current);
        const b = worldToScreen(
          ring[(index + 1) % ring.length][0],
          ring[(index + 1) % ring.length][1],
          viewportRef.current,
        );
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const lengthSquared = dx * dx + dy * dy;
        const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((screenX - a[0]) * dx + (screenY - a[1]) * dy) / lengthSquared));
        const px = a[0] + t * dx;
        const py = a[1] + t * dy;
        const dist = Math.hypot(px - screenX, py - screenY);
        if (dist < bestDistance) {
          bestDistance = dist;
          bestIndex = index;
        }
      }
      if (bestDistance <= 8 && bestIndex >= 0) {
        const world = screenToWorld(screenX, screenY, viewportRef.current);
        const coordinates = selectedProvince.geometry.coordinates.map((ring) => [...ring]);
        const ringWithNew = coordinates[0] ?? [];
        const insertAt = Math.min(bestIndex + 1, ringWithNew.length - 1);
        ringWithNew.splice(insertAt, 0, [world[0], world[1]]);
        onBeginEdit();
        onUpdateGeometry(selectedProvince.id, {
          type: 'Polygon',
          coordinates,
        });
        onEndEdit();
      }
    }
  };

  const handleContextMenu = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    if (tool !== 'select' || !selectedProvince) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = event.clientX - rect.left;
    const screenY = event.clientY - rect.top;
    const ring = selectedProvince.geometry.coordinates[0] ?? [];
    const unique = openRing(ring);
    if (unique.length <= 3) return;
    for (let index = 0; index < unique.length; index += 1) {
      const [x, y] = worldToScreen(unique[index][0], unique[index][1], viewportRef.current);
      if (Math.hypot(x - screenX, y - screenY) <= 9) {
        const coordinates = selectedProvince.geometry.coordinates.map((item) => [...item]);
        const nextRing = coordinates[0] ?? [];
        nextRing.splice(index, 1);
        if (index === 0) nextRing[nextRing.length - 1] = [nextRing[0][0], nextRing[0][1]];
        onBeginEdit();
        onUpdateGeometry(selectedProvince.id, {
          type: 'Polygon',
          coordinates,
        });
        onEndEdit();
        return;
      }
    }
  };

  const cursorClass =
    tool === 'pan'
      ? 'cursor-grab'
      : tool === 'polygon'
        ? 'cursor-crosshair'
        : 'cursor-default';

  return (
    <div ref={containerRef} className="map-canvas-wrap">
      <canvas
        ref={canvasRef}
        className={`map-canvas ${cursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      />

      <div className="map-controls">
        <button type="button" title="تكبير" onClick={() => zoomBy(1.25)}>
          <Plus size={16} />
        </button>
        <button type="button" title="تصغير" onClick={() => zoomBy(1 / 1.25)}>
          <Minus size={16} />
        </button>
        <button type="button" title="ملاءمة الخريطة" onClick={fitToProject}>
          <Maximize size={16} />
        </button>
        <button
          type="button"
          title="إعادة ضبط العرض"
          onClick={() => {
            setDraftPoints([]);
            setCursorWorld(null);
            fitToProject();
          }}
        >
          <Crosshair size={16} />
        </button>
      </div>

      {project.provinces.length === 0 && (
        <div className="empty-map">
          <div className="empty-map-kicker">ATLAS</div>
          <h2>الخريطة فارغة</h2>
          <p>ارسم أول مقاطعة، أو استورد ملف GeoJSON / مشروعاً موجوداً.</p>
          <div className="empty-map-actions">
            <button type="button" className="btn btn-primary" onClick={() => onToolChange('polygon')}>
              ابدأ الرسم
            </button>
            <button type="button" className="btn" onClick={fitToProject}>
              ملاءمة العالم
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
