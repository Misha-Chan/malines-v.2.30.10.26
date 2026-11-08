import { confidenceGlyph, formatConfidence, statusLabel, statusTone } from '../lib/format';

export function ConfidenceBadge({ value, showLabel = true }: { value: number; showLabel?: boolean }) {
  return (
    <span className={`confidence confidence-${value >= 0.75 ? 'high' : value >= 0.5 ? 'medium' : 'low'}`} title={`الثقة: ${Math.round(value * 100)}%`}>
      <span className="confidence-glyph">{confidenceGlyph(value)}</span>
      {showLabel ? <span>{formatConfidence(value)}</span> : null}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge status-${statusTone(status)}`}>{statusLabel(status)}</span>;
}

export function SourceBadge({ source }: { source: 'context' | 'estimated' }) {
  return <span className={`source-badge source-${source}`}>{source === 'context' ? 'سياق' : 'تقدير'}</span>;
}
