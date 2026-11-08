import { useEffect } from 'react';
import { FolderOpen, Plus, Trash2, X } from 'lucide-react';
import type { StoredScenarioSummary } from '../../shared/types';
import { formatDateTime } from '../lib/format';

export function ScenarioDrawer({
  open,
  scenarios,
  currentId,
  onClose,
  onOpen,
  onDelete,
  onNew,
}: {
  open: boolean;
  scenarios: StoredScenarioSummary[];
  currentId: string | null;
  onClose: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside className="scenario-drawer" role="dialog" aria-modal="true" aria-label="السيناريوهات المحفوظة">
        <div className="drawer-head">
          <div>
            <div className="eyebrow">LOCAL STORAGE</div>
            <h3>السيناريوهات المحفوظة</h3>
            <p>{scenarios.length} سيناريو على هذا الجهاز</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>
        <button type="button" className="btn btn-primary scenario-new" onClick={onNew}>
          <Plus size={16} /> تحليل جديد
        </button>
        <div className="scenario-list">
          {scenarios.map((scenario) => (
            <div key={scenario.id} className={`scenario-card ${scenario.id === currentId ? 'scenario-current' : ''}`}>
              <button type="button" className="scenario-main" onClick={() => onOpen(scenario.id)}>
                <div className="scenario-icon"><FolderOpen size={17} /></div>
                <div>
                  <strong>{scenario.entity_name || 'مشروع بدون اسم'}</strong>
                  <p>{scenario.request_text.slice(0, 110)}{scenario.request_text.length > 110 ? '…' : ''}</p>
                  <span>
                    {scenario.country || '—'} · <span dir="ltr">{scenario.currency || '—'}</span> · {scenario.years} سنة
                  </span>
                </div>
              </button>
              <div className="scenario-foot">
                <small>{formatDateTime(scenario.updated_at)}</small>
                <button
                  type="button"
                  className="icon-btn icon-danger"
                  title="حذف السيناريو"
                  onClick={() => onDelete(scenario.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
          {scenarios.length === 0 ? (
            <div className="empty-panel">
              <strong>لا توجد سيناريوهات محفوظة.</strong>
              <span>أكمل تحليلًا ليُحفظ تلقائيًا على هذا الجهاز.</span>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
