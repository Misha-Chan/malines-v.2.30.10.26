import {
  FileDown,
  FilePlus2,
  FileUp,
  FolderOpen,
  Redo2,
  Save,
  SaveAll,
  Undo2,
} from 'lucide-react';
import logoGold from '../assets/logo-gold.png';
import type { AtlasProject } from '../model/types';

interface TopBarProps {
  project: AtlasProject;
  dirty: boolean;
  filePath: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onImport: () => void;
  onExport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onProjectNameChange: (name: string) => void;
  onProjectNameFocus: () => void;
  onProjectNameBlur: () => void;
}

function fileName(path: string | null): string {
  if (!path) return 'لم يُحفظ بعد';
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

export function TopBar({
  project,
  dirty,
  filePath,
  canUndo,
  canRedo,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onImport,
  onExport,
  onUndo,
  onRedo,
  onProjectNameChange,
  onProjectNameFocus,
  onProjectNameBlur,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <img src={logoGold} alt="Malines" className="brand-logo" />
        <div className="brand-text">
          <div className="brand-title">MALINES</div>
          <div className="brand-subtitle">ATLAS EDITOR</div>
        </div>
      </div>

      <div className="project-block">
        <div className="project-name-row">
          <input
            className="project-name-input"
            value={project.meta.name}
            onChange={(event) => onProjectNameChange(event.target.value)}
            onFocus={onProjectNameFocus}
            onBlur={onProjectNameBlur}
            spellCheck={false}
            aria-label="اسم الخريطة"
          />
          <span className={`dirty-dot ${dirty ? 'is-dirty' : ''}`} title={dirty ? 'تغييرات غير محفوظة' : 'محفوظ'} />
        </div>
        <div className="project-file" dir="ltr">
          {fileName(filePath)}
        </div>
      </div>

      <div className="topbar-actions">
        <button type="button" className="icon-btn" title="مشروع جديد (Ctrl+N)" onClick={onNew}>
          <FilePlus2 size={17} />
        </button>
        <button type="button" className="icon-btn" title="فتح (Ctrl+O)" onClick={onOpen}>
          <FolderOpen size={17} />
        </button>
        <button type="button" className="icon-btn" title="حفظ (Ctrl+S)" onClick={onSave}>
          <Save size={17} />
        </button>
        <button type="button" className="icon-btn" title="حفظ باسم (Ctrl+Shift+S)" onClick={onSaveAs}>
          <SaveAll size={17} />
        </button>
        <span className="topbar-separator" />
        <button type="button" className="icon-btn" title="استيراد GeoJSON / مشروع" onClick={onImport}>
          <FileUp size={17} />
        </button>
        <button type="button" className="icon-btn" title="تصدير GeoJSON (Ctrl+E)" onClick={onExport}>
          <FileDown size={17} />
        </button>
        <span className="topbar-separator" />
        <button
          type="button"
          className="icon-btn"
          title="تراجع (Ctrl+Z)"
          onClick={onUndo}
          disabled={!canUndo}
        >
          <Undo2 size={17} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="إعادة (Ctrl+Shift+Z)"
          onClick={onRedo}
          disabled={!canRedo}
        >
          <Redo2 size={17} />
        </button>
      </div>
    </header>
  );
}
