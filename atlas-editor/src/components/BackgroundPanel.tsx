import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import type { AtlasProject, MapBackground } from '../model/types';

interface BackgroundPanelProps {
  project: AtlasProject;
  onLoad: () => void;
  onRemove: () => void;
  onUpdate: (patch: Partial<MapBackground>, mode: 'live' | 'commit') => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
}

export function BackgroundPanel({
  project,
  onLoad,
  onRemove,
  onUpdate,
  onBeginEdit,
  onEndEdit,
}: BackgroundPanelProps) {
  const background = project.background;
  const sizeMb = background
    ? Math.round((background.dataUrl.length * 0.75 * 10) / (1024 * 1024)) / 10
    : 0;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-kicker">REFERENCE</div>
          <h2>خلفية الخريطة</h2>
        </div>
        {background && (
          <button type="button" className="icon-btn danger" title="إزالة الخلفية" onClick={onRemove}>
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <div className="panel-note">
        حمّل صورة خريطة العالم أو خريطة مرجعية، ثم اضبط حدودها الجغرافية لتطابق الرسم. تُحفظ
        الصورة داخل ملف المشروع.
      </div>

      {!background ? (
        <button type="button" className="dropzone" onClick={onLoad}>
          <ImagePlus size={28} />
          <strong>اختيار صورة خلفية</strong>
          <span>PNG / JPG / WEBP</span>
        </button>
      ) : (
        <>
          <div className="background-preview">
            <img src={background.dataUrl} alt="" />
            <div className="background-preview-meta">
              <strong>{background.name}</strong>
              <span>{sizeMb} MB داخل المشروع</span>
            </div>
          </div>

          <label className="field">
            <span className="field-label">الشفافية: {Math.round(background.opacity * 100)}%</span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.01}
              value={background.opacity}
              onChange={(event) =>
                onUpdate({ opacity: Number(event.target.value) }, 'live')
              }
              onPointerDown={onBeginEdit}
              onPointerUp={onEndEdit}
            />
          </label>

          <div className="section-title">الحدود الجغرافية</div>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">الغرب (lon)</span>
              <input
                dir="ltr"
                type="number"
                step={0.1}
                value={background.bounds.west}
                onChange={(event) =>
                  onUpdate(
                    {
                      bounds: { ...background.bounds, west: Number(event.target.value) },
                    },
                    'live',
                  )
                }
                onFocus={onBeginEdit}
                onBlur={onEndEdit}
              />
            </label>
            <label className="field">
              <span className="field-label">الشرق (lon)</span>
              <input
                dir="ltr"
                type="number"
                step={0.1}
                value={background.bounds.east}
                onChange={(event) =>
                  onUpdate(
                    {
                      bounds: { ...background.bounds, east: Number(event.target.value) },
                    },
                    'live',
                  )
                }
                onFocus={onBeginEdit}
                onBlur={onEndEdit}
              />
            </label>
            <label className="field">
              <span className="field-label">الجنوب (lat)</span>
              <input
                dir="ltr"
                type="number"
                step={0.1}
                value={background.bounds.south}
                onChange={(event) =>
                  onUpdate(
                    {
                      bounds: { ...background.bounds, south: Number(event.target.value) },
                    },
                    'live',
                  )
                }
                onFocus={onBeginEdit}
                onBlur={onEndEdit}
              />
            </label>
            <label className="field">
              <span className="field-label">الشمال (lat)</span>
              <input
                dir="ltr"
                type="number"
                step={0.1}
                value={background.bounds.north}
                onChange={(event) =>
                  onUpdate(
                    {
                      bounds: { ...background.bounds, north: Number(event.target.value) },
                    },
                    'live',
                  )
                }
                onFocus={onBeginEdit}
                onBlur={onEndEdit}
              />
            </label>
          </div>

          <div className="button-row">
            <button
              type="button"
              className="btn"
              onClick={() =>
                onUpdate(
                  {
                    bounds: { west: -180, south: -85, east: 180, north: 85 },
                  },
                  'commit',
                )
              }
            >
              <RotateCcw size={14} />
              حدود العالم
            </button>
            <button type="button" className="btn" onClick={onLoad}>
              <ImagePlus size={14} />
              استبدال الصورة
            </button>
          </div>
        </>
      )}
    </div>
  );
}
