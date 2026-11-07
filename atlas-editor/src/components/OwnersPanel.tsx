import { Plus, Trash2 } from 'lucide-react';
import type { AtlasOwner, AtlasProject } from '../model/types';

interface OwnersPanelProps {
  project: AtlasProject;
  counts: Map<string, number>;
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<AtlasOwner>, mode: 'live' | 'commit') => void;
  onDelete: (id: string) => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
}

export function OwnersPanel({
  project,
  counts,
  onAdd,
  onUpdate,
  onDelete,
  onBeginEdit,
  onEndEdit,
}: OwnersPanelProps) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-kicker">OWNERS</div>
          <h2>الملاك</h2>
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={onAdd}>
          <Plus size={14} />
          مالك
        </button>
      </div>

      <div className="panel-note">
        المالك هو الدولة أو الكيان الذي تسيطر عليه المقاطعة. اللون يُستخدم لتلوين الخريطة.
      </div>

      <div className="compact-list">
        {project.owners.map((owner) => {
          const count = counts.get(owner.id) ?? 0;
          return (
            <div className="owner-row" key={owner.id}>
              <input
                className="region-color"
                type="color"
                value={owner.color}
                title="لون المالك"
                onChange={(event) =>
                  onUpdate(owner.id, { color: event.target.value }, 'commit')
                }
              />
              <div className="owner-fields">
                <input
                  value={owner.name_ar}
                  placeholder="الاسم العربي"
                  onChange={(event) =>
                    onUpdate(owner.id, { name_ar: event.target.value }, 'live')
                  }
                  onFocus={onBeginEdit}
                  onBlur={onEndEdit}
                />
                <input
                  dir="ltr"
                  value={owner.name}
                  placeholder="English name"
                  onChange={(event) =>
                    onUpdate(owner.id, { name: event.target.value }, 'live')
                  }
                  onFocus={onBeginEdit}
                  onBlur={onEndEdit}
                />
                <div className="owner-id" dir="ltr">
                  {owner.id}
                </div>
              </div>
              <div className="row-count" title="عدد المقاطعات">
                {count}
              </div>
              <button
                type="button"
                className="icon-btn danger"
                title="حذف المالك وإلغاء ملكيته للمقاطعات"
                onClick={() => onDelete(owner.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}
        {project.owners.length === 0 && (
          <div className="list-empty">لا يوجد ملاك بعد. أضف مالكاً ثم أسنِد المقاطعات إليه.</div>
        )}
      </div>
    </div>
  );
}
