import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
} from 'react';
import type {
  AtlasOwner,
  AtlasProject,
  AtlasProvince,
  AtlasRegion,
  MapBackground,
  Point,
  PolygonGeometry,
  Tool,
} from './model/types';
import {
  createEmptyProject,
  createProvince,
  makeOwnerId,
  makeProvinceId,
  OWNER_COLORS,
} from './model/types';
import { closeRing, polygonAreaKm2, projectStats } from './model/geo';
import {
  AtlasImportError,
  createOwnerForProject,
  exportGeoJSON,
  exportProjectJson,
  parseAtlasFile,
  safeFileStem,
  type ImportResult,
} from './model/importExport';
import { validateProject, type ValidationIssue } from './model/validation';
import { useProjectHistory } from './state/useProjectHistory';
import { TopBar } from './components/TopBar';
import { ToolRail } from './components/ToolRail';
import { MapCanvas } from './components/MapCanvas';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { ToastStack, type ToastKind, type ToastMessage } from './components/Toast';
import type {
  AtlasOpenImageResult,
  AtlasOpenTextResult,
  AtlasSaveTextResult,
} from './types/global';

function pickBrowserFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

async function openTextFile(options?: {
  title?: string;
  filters?: { name: string; extensions: string[] }[];
}): Promise<AtlasOpenTextResult> {
  if (window.atlas) return window.atlas.openTextFile(options);
  const file = await pickBrowserFile('.json,.geojson,application/json');
  if (!file) return { canceled: true };
  return { canceled: false, filePath: file.name, content: await file.text() };
}

async function saveTextFile(options: {
  title?: string;
  defaultPath?: string;
  content: string;
  filters?: { name: string; extensions: string[] }[];
}): Promise<AtlasSaveTextResult> {
  if (window.atlas) return window.atlas.saveTextFile(options);
  const name = (options.defaultPath ?? 'malines-atlas.json').split(/[/\\]/).pop() ?? 'malines-atlas.json';
  const blob = new Blob([options.content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
  return { canceled: false, filePath: name };
}

async function openImageFile(): Promise<AtlasOpenImageResult> {
  if (window.atlas) return window.atlas.openImageFile();
  const file = await pickBrowserFile('image/png,image/jpeg,image/webp');
  if (!file) return { canceled: true };
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return { canceled: false, filePath: file.name, name: file.name, dataUrl };
}

function errorMessage(error: unknown): string {
  if (error instanceof AtlasImportError) return error.message;
  if (error instanceof Error) return error.message;
  return 'حدث خطأ غير متوقع.';
}

export default function App() {
  const history = useProjectHistory(createEmptyProject());
  const project = history.project;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [showLabels, setShowLabels] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showSea, setShowSea] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [focusSignal, setFocusSignal] = useState<{ id: string; nonce: number } | null>(null);
  const [cursor, setCursor] = useState({ lon: 0, lat: 0 });
  const [zoom, setZoom] = useState(2);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('provinces');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [importWarnings, setImportWarnings] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const toastIdRef = useRef(1);
  const focusNonceRef = useRef(0);
  const fitNonceRef = useRef(0);

  const selectedProvince = useMemo(
    () => project.provinces.find((province) => province.id === selectedId) ?? null,
    [project.provinces, selectedId],
  );

  const stats = useMemo(() => projectStats(project), [project]);

  const regionCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const province of project.provinces) {
      counts.set(province.region_id, (counts.get(province.region_id) ?? 0) + 1);
    }
    return counts;
  }, [project.provinces]);

  const ownerCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const province of project.provinces) {
      if (province.owner_id) {
        counts.set(province.owner_id, (counts.get(province.owner_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [project.provinces]);

  const showToast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = toastIdRef.current++;
    setToasts((current) => [...current, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4800);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIssues(validateProject(project));
    }, 280);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    document.title = `${project.meta.name || 'Malines Atlas'}${history.dirty ? ' •' : ''} — Malines Atlas Editor`;
  }, [project.meta.name, history.dirty]);

  useEffect(() => {
    window.atlas?.setDirty(history.dirty);
  }, [history.dirty]);

  useEffect(() => {
    if (!history.dirty || window.atlas) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [history.dirty]);

  const fitMap = useCallback(() => {
    fitNonceRef.current += 1;
    setFitSignal(fitNonceRef.current);
  }, []);

  const focusProvince = useCallback((id: string, openProperties = true) => {
    focusNonceRef.current += 1;
    setFocusSignal({ id, nonce: focusNonceRef.current });
    setSelectedId(id);
    if (openProperties) setSidebarTab('properties');
  }, []);

  const selectFromMap = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setSidebarTab('properties');
  }, []);

  const newProject = useCallback(() => {
    if (history.dirty && !window.confirm('لديك تغييرات غير محفوظة. بدء مشروع جديد؟')) return;
    history.reset(createEmptyProject());
    setSelectedId(null);
    setFilePath(null);
    setSidebarTab('provinces');
    setTool('select');
    fitMap();
    showToast('بدأت خريطة جديدة.', 'success');
  }, [history, fitMap, showToast]);

  const openProject = useCallback(async () => {
    if (history.dirty && !window.confirm('لديك تغييرات غير محفوظة. فتح ملف آخر؟')) return;
    try {
      setBusy(true);
      const result = await openTextFile({
        title: 'فتح مشروع Atlas أو ملف GeoJSON',
        filters: [
          { name: 'Malines Atlas / GeoJSON', extensions: ['json', 'geojson'] },
          { name: 'كل الملفات', extensions: ['*'] },
        ],
      });
      if (result.canceled || !result.content) return;
      const parsed = parseAtlasFile(result.content, result.filePath);
      history.reset(parsed.project);
      setSelectedId(null);
      setFilePath(result.filePath ?? null);
      setSidebarTab('provinces');
      fitMap();
      showToast(`تم تحميل ${parsed.imported} مقاطعة.`, 'success');
      if (parsed.warnings.length > 0) setImportWarnings(parsed.warnings);
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }, [history, fitMap, showToast]);

  const saveProject = useCallback(
    async (saveAs = false) => {
      try {
        setBusy(true);
        const defaultPath =
          !saveAs && filePath ? filePath : `${safeFileStem(project)}.atlas.json`;
        const result = await saveTextFile({
          title: saveAs ? 'حفظ المشروع باسم' : 'حفظ المشروع',
          defaultPath,
          content: exportProjectJson(project),
          filters: [
            { name: 'Malines Atlas', extensions: ['json'] },
            { name: 'كل الملفات', extensions: ['*'] },
          ],
        });
        if (result.canceled) return;
        setFilePath(result.filePath ?? defaultPath);
        history.markSaved();
        showToast('تم حفظ المشروع.', 'success');
      } catch (error) {
        showToast(errorMessage(error), 'error');
      } finally {
        setBusy(false);
      }
    },
    [filePath, history, project, showToast],
  );

  const exportMap = useCallback(async () => {
    try {
      setBusy(true);
      const result = await saveTextFile({
        title: 'تصدير GeoJSON',
        defaultPath: `${safeFileStem(project)}.geojson`,
        content: exportGeoJSON(project),
        filters: [
          { name: 'GeoJSON', extensions: ['geojson'] },
          { name: 'JSON', extensions: ['json'] },
        ],
      });
      if (result.canceled) return;
      showToast('تم تصدير GeoJSON المتوافق مع اللعبة.', 'success');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }, [project, showToast]);

  const importMap = useCallback(async () => {
    if (history.dirty && !window.confirm('سيتم استبدال الخريطة الحالية. متابعة؟')) return;
    try {
      setBusy(true);
      const result = await openTextFile({
        title: 'استيراد GeoJSON أو مشروع Atlas',
        filters: [
          { name: 'Malines Atlas / GeoJSON', extensions: ['json', 'geojson'] },
          { name: 'كل الملفات', extensions: ['*'] },
        ],
      });
      if (result.canceled || !result.content) return;
      const parsed = parseAtlasFile(result.content, result.filePath);
      history.reset(parsed.project);
      setSelectedId(null);
      setFilePath(null);
      setSidebarTab('provinces');
      fitMap();
      showToast(`تم استيراد ${parsed.imported} مقاطعة.`, 'success');
      if (parsed.warnings.length > 0) setImportWarnings(parsed.warnings);
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }, [history, fitMap, showToast]);

  const applyParsedProject = useCallback(
    (parsed: ImportResult, nextFilePath: string | null) => {
      history.reset(parsed.project);
      setSelectedId(null);
      setFilePath(nextFilePath);
      setSidebarTab('provinces');
      fitMap();
      showToast(`تم تحميل ${parsed.imported} مقاطعة.`, 'success');
      if (parsed.warnings.length > 0) setImportWarnings(parsed.warnings);
    },
    [history, fitMap, showToast],
  );

  const createProvinceFromGeometry = useCallback(
    (geometry: PolygonGeometry) => {
      const usedIds = new Set(project.provinces.map((province) => province.id));
      const id = makeProvinceId(usedIds);
      const province = createProvince(geometry, usedIds, {
        id,
        region_id: project.regions[0]?.id ?? 1,
        area_km2: polygonAreaKm2(geometry.coordinates[0] ?? []),
      });
      history.commit((current) => ({
        ...current,
        provinces: [...current.provinces, province],
      }));
      setSelectedId(id);
      setSidebarTab('properties');
      showToast('أضيفت مقاطعة جديدة. أكمل خصائصها.', 'success');
    },
    [history, project.provinces, project.regions, showToast],
  );

  const updateSelectedProvince = useCallback(
    (updater: (province: AtlasProvince) => AtlasProvince, mode: 'live' | 'commit') => {
      if (!selectedId) return;
      const apply = (current: AtlasProject): AtlasProject => ({
        ...current,
        provinces: current.provinces.map((province) =>
          province.id === selectedId ? updater(province) : province,
        ),
      });
      if (mode === 'commit') history.commit(apply);
      else history.update(apply);
    },
    [history, selectedId],
  );

  const updateGeometry = useCallback(
    (id: string, geometry: PolygonGeometry) => {
      history.update((current) => ({
        ...current,
        provinces: current.provinces.map((province) =>
          province.id === id
            ? {
                ...province,
                geometry,
                area_km2: polygonAreaKm2(geometry.coordinates[0] ?? []),
              }
            : province,
        ),
      }));
    },
    [history],
  );

  const changeProvinceId = useCallback(
    (oldId: string, newId: string): boolean => {
      if (!newId || newId === oldId) return newId === oldId;
      if (project.provinces.some((province) => province.id === newId)) {
        showToast(`المعرّف ${newId} مستخدم بالفعل.`, 'error');
        return false;
      }
      history.commit((current) => ({
        ...current,
        provinces: current.provinces.map((province) => {
          if (province.id === oldId) return { ...province, id: newId };
          if (province.neighbors.includes(oldId)) {
            return {
              ...province,
              neighbors: province.neighbors.map((neighbor) => (neighbor === oldId ? newId : neighbor)),
            };
          }
          return province;
        }),
      }));
      setSelectedId(newId);
      showToast(`تم تغيير المعرّف إلى ${newId}.`, 'success');
      return true;
    },
    [history, project.provinces, showToast],
  );

  const deleteProvince = useCallback(() => {
    if (!selectedProvince) return;
    const label = selectedProvince.name_ar || selectedProvince.name || selectedProvince.id;
    if (!window.confirm(`حذف المقاطعة «${label}»؟`)) return;
    const id = selectedProvince.id;
    history.commit((current) => ({
      ...current,
      provinces: current.provinces
        .filter((province) => province.id !== id)
        .map((province) =>
          province.neighbors.includes(id)
            ? { ...province, neighbors: province.neighbors.filter((neighbor) => neighbor !== id) }
            : province,
        ),
    }));
    setSelectedId(null);
    setSidebarTab('provinces');
    showToast('تم حذف المقاطعة.', 'success');
  }, [history, selectedProvince, showToast]);

  const duplicateProvince = useCallback(() => {
    if (!selectedProvince) return;
    const usedIds = new Set(project.provinces.map((province) => province.id));
    const id = makeProvinceId(usedIds);
    const offset = 0.35;
    const geometry: PolygonGeometry = {
      type: 'Polygon',
      coordinates: selectedProvince.geometry.coordinates.map((ring) =>
        closeRing(
          ring.map(([lon, lat]) => [
            Math.max(-180, Math.min(180, lon + offset)),
            Math.max(-90, Math.min(90, lat - offset)),
          ]),
        ),
      ),
    };
    const duplicate: AtlasProvince = {
      ...selectedProvince,
      id,
      name: selectedProvince.name ? `${selectedProvince.name} copy` : '',
      name_ar: selectedProvince.name_ar ? `${selectedProvince.name_ar} (نسخة)` : '',
      geometry,
      area_km2: polygonAreaKm2(geometry.coordinates[0] ?? []),
      neighbors: [],
    };
    history.commit((current) => ({
      ...current,
      provinces: [...current.provinces, duplicate],
    }));
    setSelectedId(id);
    focusProvince(id);
    showToast('تم تكرار المقاطعة.', 'success');
  }, [history, selectedProvince, project.provinces, focusProvince, showToast]);

  const addRegion = useCallback(() => {
    const nextId = project.regions.reduce((max, region) => Math.max(max, region.id), 0) + 1;
    const region: AtlasRegion = {
      id: nextId,
      name: `Region ${nextId}`,
      name_ar: `المنطقة ${nextId}`,
    };
    history.commit((current) => ({ ...current, regions: [...current.regions, region] }));
    showToast(`أُضيفت المنطقة ${nextId}.`, 'success');
  }, [history, project.regions, showToast]);

  const updateRegion = useCallback(
    (id: number, patch: Partial<AtlasRegion>, mode: 'live' | 'commit') => {
      const apply = (current: AtlasProject): AtlasProject => ({
        ...current,
        regions: current.regions.map((region) => (region.id === id ? { ...region, ...patch } : region)),
      });
      if (mode === 'commit') history.commit(apply);
      else history.update(apply);
    },
    [history],
  );

  const deleteRegion = useCallback(
    (id: number) => {
      const count = regionCounts.get(id) ?? 0;
      if (count > 0) {
        showToast(`لا يمكن حذف المنطقة ${id}: تحتوي ${count} مقاطعة.`, 'error');
        return;
      }
      history.commit((current) => ({
        ...current,
        regions: current.regions.filter((region) => region.id !== id),
      }));
      showToast(`حُذفت المنطقة ${id}.`, 'success');
    },
    [history, regionCounts, showToast],
  );

  const addOwner = useCallback(() => {
    const owner = createOwnerForProject(
      project,
      `مالك ${project.owners.length + 1}`,
      `Owner ${project.owners.length + 1}`,
    );
    history.commit((current) => ({ ...current, owners: [...current.owners, owner] }));
    showToast('أُضيف مالك جديد.', 'success');
  }, [history, project, showToast]);

  const updateOwner = useCallback(
    (id: string, patch: Partial<AtlasOwner>, mode: 'live' | 'commit') => {
      const apply = (current: AtlasProject): AtlasProject => ({
        ...current,
        owners: current.owners.map((owner) => (owner.id === id ? { ...owner, ...patch } : owner)),
      });
      if (mode === 'commit') history.commit(apply);
      else history.update(apply);
    },
    [history],
  );

  const deleteOwner = useCallback(
    (id: string) => {
      const owner = project.owners.find((item) => item.id === id);
      if (!owner) return;
      if (!window.confirm(`حذف المالك «${owner.name_ar || owner.name}» وإلغاء ملكيته للمقاطعات؟`)) return;
      history.commit((current) => ({
        ...current,
        owners: current.owners.filter((item) => item.id !== id),
        provinces: current.provinces.map((province) =>
          province.owner_id === id || province.controller_id === id
            ? {
                ...province,
                owner_id: province.owner_id === id ? null : province.owner_id,
                controller_id: province.controller_id === id ? null : province.controller_id,
              }
            : province,
        ),
      }));
      showToast('حُذف المالك وأُلغيت ملكيته.', 'success');
    },
    [history, project.owners, showToast],
  );

  const loadBackground = useCallback(async () => {
    try {
      setBusy(true);
      const result = await openImageFile();
      if (result.canceled || !result.dataUrl) return;
      if (result.dataUrl.length > 14_000_000) {
        showToast('الصورة كبيرة؛ قد يكبر ملف المشروع كثيراً.', 'info');
      }
      const background: MapBackground = {
        dataUrl: result.dataUrl,
        name: result.name ?? 'خلفية الخريطة',
        opacity: 0.55,
        bounds: { west: -180, south: -85, east: 180, north: 85 },
      };
      history.commit((current) => ({ ...current, background }));
      setSidebarTab('background');
      showToast('أُضيفت خلفية الخريطة. اضبط حدودها إن لزم.', 'success');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }, [history, showToast]);

  const removeBackground = useCallback(() => {
    history.commit((current) => ({ ...current, background: null }));
    showToast('أُزيلت الخلفية.', 'success');
  }, [history, showToast]);

  const updateBackground = useCallback(
    (patch: Partial<MapBackground>, mode: 'live' | 'commit') => {
      const apply = (current: AtlasProject): AtlasProject => ({
        ...current,
        background: current.background ? { ...current.background, ...patch } : null,
      });
      if (mode === 'commit') history.commit(apply);
      else history.update(apply);
    },
    [history],
  );

  const handleProjectNameChange = useCallback(
    (name: string) => {
      history.update((current) => ({ ...current, meta: { ...current.meta, name } }));
    },
    [history],
  );

  const handleDrop = useCallback(
    async (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragActive(false);
      const files = Array.from(event.dataTransfer.files);
      if (files.length === 0) return;
      const mapFile = files.find((file) => /\.(geojson|json)$/i.test(file.name));
      const imageFile = files.find(
        (file) => file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name),
      );

      try {
        setBusy(true);
        if (mapFile) {
          if (history.dirty && !window.confirm('سيتم استبدال الخريطة الحالية بالملف المسحوب. متابعة؟')) {
            return;
          }
          const parsed = parseAtlasFile(await mapFile.text(), mapFile.name);
          applyParsedProject(parsed, null);
          return;
        }
        if (imageFile) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(imageFile);
          });
          if (dataUrl.length > 14_000_000) {
            showToast('الصورة كبيرة؛ قد يكبر ملف المشروع كثيراً.', 'info');
          }
          const background: MapBackground = {
            dataUrl,
            name: imageFile.name || 'خلفية الخريطة',
            opacity: 0.55,
            bounds: { west: -180, south: -85, east: 180, north: 85 },
          };
          history.commit((current) => ({ ...current, background }));
          setSidebarTab('background');
          showToast('أُضيفت صورة الخلفية.', 'success');
          return;
        }
        showToast('الملف المسحوب غير مدعوم. اسحب GeoJSON أو مشروع Atlas أو صورة.', 'error');
      } catch (error) {
        showToast(errorMessage(error), 'error');
      } finally {
        setBusy(false);
      }
    },
    [applyParsedProject, history, showToast],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod) {
        if (key === 's') {
          event.preventDefault();
          void saveProject(event.shiftKey);
        } else if (key === 'o') {
          event.preventDefault();
          void openProject();
        } else if (key === 'n') {
          event.preventDefault();
          newProject();
        } else if (key === 'e') {
          event.preventDefault();
          void exportMap();
        } else if (key === 'z') {
          event.preventDefault();
          if (event.shiftKey) history.redo();
          else history.undo();
        } else if (key === 'y') {
          event.preventDefault();
          history.redo();
        }
        return;
      }

      if (key === 'v') setTool('select');
      else if (key === 'p') setTool('polygon');
      else if (key === 'h') setTool('pan');
      else if (key === 'f') fitMap();
      else if (key === 'delete' && selectedId && tool === 'select') {
        event.preventDefault();
        deleteProvince();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    deleteProvince,
    exportMap,
    fitMap,
    history,
    newProject,
    openProject,
    saveProject,
    selectedId,
    tool,
  ]);

  return (
    <div
      className={`app-shell ${dragActive ? 'is-dragging' : ''}`}
      onDragEnter={(event) => {
        event.preventDefault();
        setDragActive(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragActive(false);
      }}
      onDrop={(event) => void handleDrop(event)}
    >
      <TopBar
        project={project}
        dirty={history.dirty}
        filePath={filePath}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onNew={newProject}
        onOpen={() => void openProject()}
        onSave={() => void saveProject(false)}
        onSaveAs={() => void saveProject(true)}
        onImport={() => void importMap()}
        onExport={() => void exportMap()}
        onUndo={history.undo}
        onRedo={history.redo}
        onProjectNameChange={handleProjectNameChange}
        onProjectNameFocus={history.beginTransaction}
        onProjectNameBlur={history.endTransaction}
      />

      <div className="workspace">
        <ToolRail
          tool={tool}
          onToolChange={setTool}
          showLabels={showLabels}
          onShowLabelsChange={setShowLabels}
          showGrid={showGrid}
          onShowGridChange={setShowGrid}
          showSea={showSea}
          onShowSeaChange={setShowSea}
        />

        <MapCanvas
          project={project}
          selectedId={selectedId}
          tool={tool}
          showLabels={showLabels}
          showGrid={showGrid}
          showSea={showSea}
          fitSignal={fitSignal}
          focusSignal={focusSignal}
          onSelect={selectFromMap}
          onCreateProvince={createProvinceFromGeometry}
          onUpdateGeometry={updateGeometry}
          onBeginEdit={history.beginTransaction}
          onEndEdit={history.endTransaction}
          onCursor={(lon, lat) => setCursor({ lon, lat })}
          onZoom={setZoom}
          onToolChange={setTool}
        />

        <Sidebar
          tab={sidebarTab}
          onTabChange={setSidebarTab}
          project={project}
          selectedId={selectedId}
          selectedProvince={selectedProvince}
          issues={issues}
          regionCounts={regionCounts}
          ownerCounts={ownerCounts}
          onSelectProvince={focusProvince}
          onAddProvince={() => {
            setTool('polygon');
            setSidebarTab('provinces');
          }}
          onUpdateProvince={updateSelectedProvince}
          onIdChange={changeProvinceId}
          onDeleteProvince={deleteProvince}
          onDuplicateProvince={duplicateProvince}
          onAddRegion={addRegion}
          onUpdateRegion={updateRegion}
          onDeleteRegion={deleteRegion}
          onAddOwner={addOwner}
          onUpdateOwner={updateOwner}
          onDeleteOwner={deleteOwner}
          onLoadBackground={() => void loadBackground()}
          onRemoveBackground={removeBackground}
          onUpdateBackground={updateBackground}
          onBeginEdit={history.beginTransaction}
          onEndEdit={history.endTransaction}
        />
      </div>

      <StatusBar
        lon={cursor.lon}
        lat={cursor.lat}
        zoom={zoom}
        provinces={stats.provinces}
        land={stats.land}
        sea={stats.sea}
        regions={stats.regions}
        tool={tool}
        selectedName={selectedProvince ? selectedProvince.name_ar || selectedProvince.name || selectedProvince.id : null}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))}
      />

      {busy && <div className="busy-line" />}

      {importWarnings && (
        <div className="modal-backdrop" onClick={() => setImportWarnings(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="panel-kicker">IMPORT REPORT</div>
                <h2>ملاحظات الاستيراد</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setImportWarnings(null)}>
                إغلاق
              </button>
            </div>
            <div className="modal-body">
              <ul>
                {importWarnings.map((warning, index) => (
                  <li key={`${warning}-${index}`}>{warning}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {dragActive && (
        <div className="drop-overlay">
          <div className="drop-overlay-card">
            <strong>أفلت الملف هنا</strong>
            <span>GeoJSON أو مشروع Atlas أو صورة خلفية</span>
          </div>
        </div>
      )}
    </div>
  );
}
