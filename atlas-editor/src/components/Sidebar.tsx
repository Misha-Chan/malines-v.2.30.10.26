import {
  Image as ImageIcon,
  List,
  Map as MapIcon,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import type {
  AtlasOwner,
  AtlasProject,
  AtlasProvince,
  AtlasRegion,
  MapBackground,
} from '../model/types';
import type { ValidationIssue } from '../model/validation';
import { ProvinceList } from './ProvinceList';
import { PropertiesPanel } from './PropertiesPanel';
import { RegionsPanel } from './RegionsPanel';
import { OwnersPanel } from './OwnersPanel';
import { ValidationPanel } from './ValidationPanel';
import { BackgroundPanel } from './BackgroundPanel';

export type SidebarTab =
  | 'provinces'
  | 'properties'
  | 'regions'
  | 'owners'
  | 'validation'
  | 'background';

interface SidebarProps {
  tab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  project: AtlasProject;
  selectedId: string | null;
  selectedProvince: AtlasProvince | null;
  issues: ValidationIssue[];
  regionCounts: Map<number, number>;
  ownerCounts: Map<string, number>;
  onSelectProvince: (id: string) => void;
  onAddProvince: () => void;
  onUpdateProvince: (
    updater: (province: AtlasProvince) => AtlasProvince,
    mode: 'live' | 'commit',
  ) => void;
  onIdChange: (oldId: string, newId: string) => boolean;
  onDeleteProvince: () => void;
  onDuplicateProvince: () => void;
  onAddRegion: () => void;
  onUpdateRegion: (
    id: number,
    patch: Partial<AtlasRegion>,
    mode: 'live' | 'commit',
  ) => void;
  onDeleteRegion: (id: number) => void;
  onAddOwner: () => void;
  onUpdateOwner: (id: string, patch: Partial<AtlasOwner>, mode: 'live' | 'commit') => void;
  onDeleteOwner: (id: string) => void;
  onLoadBackground: () => void;
  onRemoveBackground: () => void;
  onUpdateBackground: (patch: Partial<MapBackground>, mode: 'live' | 'commit') => void;
  onBeginEdit: () => void;
  onEndEdit: () => void;
}

const tabs: {
  id: SidebarTab;
  label: string;
  icon: typeof List;
}[] = [
  { id: 'provinces', label: 'المقاطعات', icon: List },
  { id: 'properties', label: 'الخصائص', icon: SlidersHorizontal },
  { id: 'regions', label: 'المناطق', icon: MapIcon },
  { id: 'owners', label: 'الملاك', icon: Users },
  { id: 'validation', label: 'الفحص', icon: ShieldCheck },
  { id: 'background', label: 'الخلفية', icon: ImageIcon },
];

export function Sidebar(props: SidebarProps) {
  const errors = props.issues.filter((issue) => issue.severity === 'error').length;

  return (
    <aside className="sidebar">
      <div className="sidebar-tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              type="button"
              key={tab.id}
              className={`sidebar-tab ${props.tab === tab.id ? 'is-active' : ''}`}
              onClick={() => props.onTabChange(tab.id)}
              title={tab.label}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
              {tab.id === 'validation' && errors > 0 && (
                <span className="tab-badge">{errors}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="sidebar-content">
        {props.tab === 'provinces' && (
          <ProvinceList
            project={props.project}
            selectedId={props.selectedId}
            onSelect={props.onSelectProvince}
            onAdd={props.onAddProvince}
          />
        )}
        {props.tab === 'properties' && (
          <PropertiesPanel
            project={props.project}
            province={props.selectedProvince}
            onUpdate={props.onUpdateProvince}
            onIdChange={props.onIdChange}
            onDelete={props.onDeleteProvince}
            onDuplicate={props.onDuplicateProvince}
            onBeginEdit={props.onBeginEdit}
            onEndEdit={props.onEndEdit}
          />
        )}
        {props.tab === 'regions' && (
          <RegionsPanel
            project={props.project}
            counts={props.regionCounts}
            onAdd={props.onAddRegion}
            onUpdate={props.onUpdateRegion}
            onDelete={props.onDeleteRegion}
            onBeginEdit={props.onBeginEdit}
            onEndEdit={props.onEndEdit}
          />
        )}
        {props.tab === 'owners' && (
          <OwnersPanel
            project={props.project}
            counts={props.ownerCounts}
            onAdd={props.onAddOwner}
            onUpdate={props.onUpdateOwner}
            onDelete={props.onDeleteOwner}
            onBeginEdit={props.onBeginEdit}
            onEndEdit={props.onEndEdit}
          />
        )}
        {props.tab === 'validation' && (
          <ValidationPanel issues={props.issues} onSelectProvince={props.onSelectProvince} />
        )}
        {props.tab === 'background' && (
          <BackgroundPanel
            project={props.project}
            onLoad={props.onLoadBackground}
            onRemove={props.onRemoveBackground}
            onUpdate={props.onUpdateBackground}
            onBeginEdit={props.onBeginEdit}
            onEndEdit={props.onEndEdit}
          />
        )}
      </div>
    </aside>
  );
}
