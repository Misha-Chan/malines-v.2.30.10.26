import { useEffect, useState, type ReactNode } from 'react';
import { Copy, Crosshair, Ruler, Trash2 } from 'lucide-react';
import type { AtlasProject, AtlasProvince } from '../model/types';
import { CLIMATE_OPTIONS, TERRAIN_OPTIONS } from '../model/types';
import { closeRing, polygonAreaKm2 } from '../model/geo';

interface PropertiesPanelProps {
  project: AtlasProject;
  province: AtlasProvince | null;
  onUpdate: (
    updater: (province: AtlasProvince) => AtlasProvince,
    mode: 'live' | 'commit',
  ) => void;
  onIdChange: (oldId: string, newId: string) => boolean;
  onDelete: () => void;
  onDuplicate: () => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
}

function Field({
  label,
  hint,
  children,
  wide,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={`field ${wide ? 'field-wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function PropertiesPanel({
  project,
  province,
  onUpdate,
  onIdChange,
  onDelete,
  onDuplicate,
  onBeginEdit,
  onEndEdit,
}: PropertiesPanelProps) {
  const [idDraft, setIdDraft] = useState(province?.id ?? '');
  const [idError, setIdError] = useState('');

  useEffect(() => {
    setIdDraft(province?.id ?? '');
    setIdError('');
  }, [province?.id]);

  if (!province) {
    return (
      <div className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-kicker">INSPECTOR</div>
            <h2>الخصائص</h2>
          </div>
        </div>
        <div className="panel-empty">
          اختر مقاطعة من القائمة أو من الخريطة لعرض خصائصها وتعديلها.
        </div>
      </div>
    );
  }

  const region = project.regions.find((item) => item.id === province.region_id);
  const owner = project.owners.find((item) => item.id === province.owner_id);
  const controller = project.owners.find((item) => item.id === province.controller_id);
  const ring = province.geometry.coordinates[0] ?? [];
  const points = Math.max(0, ring.length - 1);

  return (
    <div className="panel inspector-panel">
      <div className="panel-header inspector-header">
        <div className="inspector-title">
          <span
            className="inspector-color"
            style={{ background: province.is_sea ? '#1f3b57' : owner?.color ?? '#3a3a3a' }}
          />
          <div>
            <div className="panel-kicker">PROVINCE</div>
            <h2>{province.name_ar || province.name || province.id}</h2>
            <div className="inspector-subline">
              <span dir="ltr">{province.id}</span>
              <span className="dot-separator">·</span>
              <span>{region?.name_ar ?? `منطقة ${province.region_id}`}</span>
            </div>
          </div>
        </div>
        <div className="inspector-actions">
          <button type="button" className="icon-btn" title="تكرار المقاطعة" onClick={onDuplicate}>
            <Copy size={16} />
          </button>
          <button type="button" className="icon-btn danger" title="حذف المقاطعة" onClick={onDelete}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="inspector-body">
        <div className="section-title">الهوية</div>
        <div className="form-grid">
          <Field label="المعرّف" hint={idError || 'فريد داخل الخريطة'}>
            <input
              dir="ltr"
              value={idDraft}
              onChange={(event) => {
                setIdDraft(event.target.value);
                setIdError('');
              }}
              onBlur={() => {
                const next = idDraft.trim();
                if (!next) {
                  setIdDraft(province.id);
                  setIdError('المعرّف لا يمكن أن يكون فارغاً.');
                  return;
                }
                if (next === province.id) return;
                const ok = onIdChange(province.id, next);
                if (!ok) {
                  setIdDraft(province.id);
                  setIdError('هذا المعرّف مستخدم بالفعل.');
                }
              }}
            />
          </Field>
          <Field label="المنطقة">
            <select
              value={province.region_id}
              onChange={(event) =>
                onUpdate(
                  (item) => ({ ...item, region_id: Number(event.target.value) }),
                  'commit',
                )
              }
            >
              {project.regions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id} — {item.name_ar || item.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="الاسم العربي">
            <input
              value={province.name_ar}
              onChange={(event) =>
                onUpdate((item) => ({ ...item, name_ar: event.target.value }), 'live')
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
          <Field label="الاسم الإنجليزي">
            <input
              dir="ltr"
              value={province.name}
              onChange={(event) =>
                onUpdate((item) => ({ ...item, name: event.target.value }), 'live')
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
        </div>

        <div className="section-title">الجغرافيا</div>
        <div className="form-grid">
          <Field label="التضاريس">
            <select
              value={province.terrain}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    terrain: event.target.value,
                    is_sea: event.target.value === 'sea' ? true : item.is_sea,
                  }),
                  'commit',
                )
              }
            >
              {!TERRAIN_OPTIONS.some((option) => option.value === province.terrain) && (
                <option value={province.terrain}>{province.terrain}</option>
              )}
              {TERRAIN_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} ({option.value})
                </option>
              ))}
            </select>
          </Field>
          <Field label="المناخ">
            <select
              value={province.climate}
              onChange={(event) =>
                onUpdate((item) => ({ ...item, climate: event.target.value }), 'commit')
              }
            >
              {!CLIMATE_OPTIONS.some((option) => option.value === province.climate) && (
                <option value={province.climate}>{province.climate}</option>
              )}
              {CLIMATE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} ({option.value})
                </option>
              ))}
            </select>
          </Field>
          <Field label="المساحة (كم²)">
            <div className="inline-field">
              <input
                dir="ltr"
                type="number"
                min={0}
                step={1}
                value={province.area_km2}
                onChange={(event) =>
                  onUpdate(
                    (item) => ({ ...item, area_km2: Math.max(0, Number(event.target.value) || 0) }),
                    'live',
                  )
                }
                onFocus={onBeginEdit}
                onBlur={onEndEdit}
              />
              <button
                type="button"
                className="icon-btn"
                title="احسب المساحة من المضلّع"
                onClick={() =>
                  onUpdate(
                    (item) => ({
                      ...item,
                      area_km2: polygonAreaKm2(item.geometry.coordinates[0] ?? []),
                    }),
                    'commit',
                  )
                }
              >
                <Ruler size={15} />
              </button>
            </div>
          </Field>
          <Field label="نقاط الحدود">
            <div className="readonly-value" dir="ltr">
              {points}
            </div>
          </Field>
        </div>

        <div className="check-row">
          <label>
            <input
              type="checkbox"
              checked={province.is_sea}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    is_sea: event.target.checked,
                    terrain: event.target.checked
                      ? 'sea'
                      : item.terrain === 'sea'
                        ? 'plain'
                        : item.terrain,
                  }),
                  'commit',
                )
              }
            />
            مقاطعة بحرية
          </label>
          <label>
            <input
              type="checkbox"
              checked={province.contested}
              onChange={(event) =>
                onUpdate((item) => ({ ...item, contested: event.target.checked }), 'commit')
              }
            />
            متنازع عليها
          </label>
        </div>

        <div className="section-title">السيطرة</div>
        <div className="form-grid">
          <Field label="المالك">
            <select
              value={province.owner_id ?? ''}
              onChange={(event) =>
                onUpdate(
                  (item) => ({ ...item, owner_id: event.target.value || null }),
                  'commit',
                )
              }
            >
              <option value="">بدون مالك</option>
              {project.owners.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name_ar || item.name} ({item.id})
                </option>
              ))}
            </select>
          </Field>
          <Field label="المسيطر الفعلي">
            <select
              value={province.controller_id ?? ''}
              onChange={(event) =>
                onUpdate(
                  (item) => ({ ...item, controller_id: event.target.value || null }),
                  'commit',
                )
              }
            >
              <option value="">غير محدد</option>
              {project.owners.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name_ar || item.name} ({item.id})
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="section-title">السكان والحالة</div>
        <div className="form-grid">
          <Field label="السكان">
            <input
              dir="ltr"
              type="number"
              min={0}
              step={1000}
              value={province.population}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    population: Math.max(0, Math.round(Number(event.target.value) || 0)),
                  }),
                  'live',
                )
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
          <Field label="الحامية">
            <input
              dir="ltr"
              type="number"
              min={0}
              step={100}
              value={province.garrison}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    garrison: Math.max(0, Math.round(Number(event.target.value) || 0)),
                  }),
                  'live',
                )
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
          <Field label="الولاء (0–100)">
            <input
              dir="ltr"
              type="number"
              min={0}
              max={100}
              step={1}
              value={province.loyalty}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    loyalty: Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                  }),
                  'live',
                )
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
          <Field label="الاضطراب (0–100)">
            <input
              dir="ltr"
              type="number"
              min={0}
              max={100}
              step={1}
              value={province.unrest}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    unrest: Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                  }),
                  'live',
                )
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
        </div>

        <div className="section-title">العلاقات والموارد</div>
        <div className="form-grid">
          <Field label="الجيران" hint="معرّفات مفصولة بفاصلة" wide>
            <input
              dir="ltr"
              value={province.neighbors.join(', ')}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    neighbors: event.target.value
                      .split(',')
                      .map((value) => value.trim())
                      .filter(Boolean),
                  }),
                  'live',
                )
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
          <Field label="الموارد" hint="موارد مفصولة بفاصلة" wide>
            <input
              dir="ltr"
              value={province.resources.join(', ')}
              onChange={(event) =>
                onUpdate(
                  (item) => ({
                    ...item,
                    resources: event.target.value
                      .split(',')
                      .map((value) => value.trim())
                      .filter(Boolean),
                  }),
                  'live',
                )
              }
              onFocus={onBeginEdit}
              onBlur={onEndEdit}
            />
          </Field>
        </div>

        <div className="inspector-footer">
          <button
            type="button"
            className="btn"
            onClick={() =>
              onUpdate(
                (item) => ({
                  ...item,
                  geometry: {
                    type: 'Polygon',
                    coordinates: item.geometry.coordinates.map((ring, index) =>
                      index === 0 ? closeRing(ring) : ring,
                    ),
                  },
                }),
                'commit',
              )
            }
          >
            <Crosshair size={14} />
            إغلاق الحلقة
          </button>
          <span className="inspector-owner">
            {owner ? `المالك: ${owner.name_ar || owner.name}` : 'بدون مالك'}
            {controller ? ` · المسيطر: ${controller.name_ar || controller.name}` : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
