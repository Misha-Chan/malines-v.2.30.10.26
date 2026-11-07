import { Plus, Trash2 } from 'lucide-react';
import type { AtlasProject, AtlasRegion } from '../model/types';

interface RegionsPanelProps {
  project: AtlasProject;
  counts: Map<number, number>;
  onAdd: () => void;
  onUpdate: (id: number, patch: Partial<AtlasRegion>, mode: 'live' | 'commit') => void;
  onDelete: (id: number) => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
}

export function RegionsPanel({
  project,
  counts,
  onAdd,
  onUpdate,
  onDelete,
  onBeginEdit,
  onEndEdit,
}: RegionsPanelProps) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-kicker">REGIONS</div>
          <h2>المناطق</h2>
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={onAdd}>
          <Plus size={14} />
          منطقة
        </button>
      </div>

      <div className="panel-note">
        المناطق هي التقسيم الأعلى للمقاطعات. التصميم يستهدف 16 منطقة، لكن الأداة تسمح بأي عدد.
      </div>

      <div className="compact-list">
        {project.regions.map((region) => {
          const count = counts.get(region.id) ?? 0;
          return (
            <div className="region-row" key={region.id}>
              <div className="region-id" dir="ltr">
                {region.id}
              </div>
              <input
                className="region-color"
                type="color"
                value={region.color ?? '#d4af37'}
                title="لون المنطقة"
                onChange={(event) =>
                  onUpdate(region.id, { color: event.target.value }, 'commit')
                }
              />
              <div className="region-fields">
                <input
                  value={region.name_ar}
                  placeholder="الاسم العربي"
                  onChange={(event) =>
                    onUpdate(region.id, { name_ar: event.target.value }, 'live')
                  }
                  onFocus={onBeginEdit}
                  onBlur={onEndEdit}
                />
                <input
                  dir="ltr"
                  value={region.name}
                  placeholder="English name"
                  onChange={(event) =>
                    onUpdate(region.id, { name: event.target.value }, 'live')
                  }
                  onFocus={onBeginEdit}
                  onBlur={onEndEdit}
                />
              </div>
              <div className="row-count" title="عدد المقاطعات">
                {count}
              </div>
              <button
                type="button"
                className="icon-btn danger"
                title={count > 0 ? 'لا يمكن حذف منطقة تحتوي مقاطعات' : 'حذف المنطقة'}
                onClick={() => onDelete(region.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}
        {project.regions.length === 0 && (
          <div className="list-empty">لا توجد مناطق. أضف منطقة للبدء.</div>
        )}
      </div>
    </div>
  );
}
