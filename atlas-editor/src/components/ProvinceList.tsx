import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { AtlasProject, AtlasProvince } from '../model/types';
import { EMPTY_OWNER_COLOR } from '../model/types';

interface ProvinceListProps {
  project: AtlasProject;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
}

type Filter = 'all' | 'land' | 'sea';

export function ProvinceList({ project, selectedId, onSelect, onAdd }: ProvinceListProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(300);

  const ownerName = useMemo(() => {
    const map = new Map(project.owners.map((owner) => [owner.id, owner.name_ar || owner.name]));
    return map;
  }, [project.owners]);

  const ownerColors = useMemo(() => {
    const map = new Map(project.owners.map((owner) => [owner.id, owner.color]));
    return map;
  }, [project.owners]);

  const regionName = useMemo(() => {
    const map = new Map(project.regions.map((region) => [region.id, region.name_ar || region.name]));
    return map;
  }, [project.regions]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return [...project.provinces]
      .filter((province) => {
        if (filter === 'land' && province.is_sea) return false;
        if (filter === 'sea' && !province.is_sea) return false;
        if (!normalizedQuery) return true;
        const haystack = [
          province.id,
          province.name,
          province.name_ar,
          ownerName.get(province.owner_id ?? '') ?? '',
          regionName.get(province.region_id) ?? '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => {
        if (a.region_id !== b.region_id) return a.region_id - b.region_id;
        const nameA = a.name_ar || a.name || a.id;
        const nameB = b.name_ar || b.name || b.id;
        return nameA.localeCompare(nameB, 'ar');
      });
  }, [project.provinces, filter, query, ownerName, regionName]);

  const visible = filtered.slice(0, limit);

  return (
    <div className="panel province-panel">
      <div className="panel-header">
        <div>
          <div className="panel-kicker">ATLAS</div>
          <h2>المقاطعات</h2>
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={onAdd}>
          <Plus size={14} />
          جديدة
        </button>
      </div>

      <div className="search-row">
        <Search size={15} className="search-icon" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(300);
          }}
          placeholder="ابحث بالاسم أو المعرّف أو المالك"
          aria-label="بحث المقاطعات"
        />
      </div>

      <div className="filter-row">
        {(
          [
            ['all', 'الكل'],
            ['land', 'بر'],
            ['sea', 'بحر'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`chip ${filter === value ? 'is-active' : ''}`}
            onClick={() => {
              setFilter(value);
              setLimit(300);
            }}
          >
            {label}
          </button>
        ))}
        <span className="filter-count">{filtered.length}</span>
      </div>

      <div className="province-list">
        {visible.map((province) => (
          <ProvinceRow
            key={province.id}
            province={province}
            selected={province.id === selectedId}
            ownerLabel={ownerName.get(province.owner_id ?? '') ?? ''}
            ownerColor={ownerColors.get(province.owner_id ?? '') ?? EMPTY_OWNER_COLOR}
            regionLabel={regionName.get(province.region_id) ?? `منطقة ${province.region_id}`}
            onSelect={() => onSelect(province.id)}
          />
        ))}
        {filtered.length === 0 && (
          <div className="list-empty">
            {project.provinces.length === 0
              ? 'لا توجد مقاطعات. ارسم واحدة أو استورد ملفاً.'
              : 'لا توجد نتائج مطابقة.'}
          </div>
        )}
        {filtered.length > visible.length && (
          <button type="button" className="list-more" onClick={() => setLimit((value) => value + 300)}>
            عرض {Math.min(300, filtered.length - visible.length)} نتيجة إضافية
          </button>
        )}
      </div>
    </div>
  );
}

function ProvinceRow({
  province,
  selected,
  ownerLabel,
  ownerColor,
  regionLabel,
  onSelect,
}: {
  province: AtlasProvince;
  selected: boolean;
  ownerLabel: string;
  ownerColor: string;
  regionLabel: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`province-row ${selected ? 'is-selected' : ''}`}
      onClick={onSelect}
    >
      <span
        className="province-swatch"
        style={{ background: province.is_sea ? '#1f3b57' : ownerColor }}
        title={province.is_sea ? 'مقاطعة بحرية' : ownerLabel || 'بدون مالك'}
      />
      <span className="province-main">
        <span className="province-name">{province.name_ar || province.name || province.id}</span>
        <span className="province-meta">
          <span dir="ltr">{province.id}</span>
          <span className="dot-separator">·</span>
          <span>{regionLabel}</span>
          {province.is_sea && <span className="sea-tag">بحر</span>}
        </span>
      </span>
      <span className="province-population" dir="ltr">
        {province.is_sea ? '—' : province.population.toLocaleString('en-US')}
      </span>
    </button>
  );
}
