import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { ConfidenceBadge, SourceBadge } from './Badges';

export interface DetailRow {
  label: string;
  value: ReactNode;
}

export interface DetailData {
  title: string;
  subtitle?: string;
  source?: 'context' | 'estimated';
  confidence?: number;
  rationale?: string;
  rows: DetailRow[];
}

export function DetailDrawer({ detail, onClose }: { detail: DetailData | null; onClose: () => void }) {
  if (!detail) return null;
  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-label={detail.title}>
        <div className="drawer-head">
          <div>
            <div className="eyebrow">DETAIL</div>
            <h3>{detail.title}</h3>
            {detail.subtitle ? <p dir="auto">{detail.subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>
        <div className="drawer-badges">
          {detail.source ? <SourceBadge source={detail.source} /> : null}
          {detail.confidence !== undefined ? <ConfidenceBadge value={detail.confidence} /> : null}
        </div>
        <div className="drawer-rows">
          {detail.rows.map((row) => (
            <div key={row.label} className="drawer-row">
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
        {detail.rationale ? (
          <div className="drawer-rationale">
            <div className="eyebrow">RATIONALE</div>
            <p>{detail.rationale}</p>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
