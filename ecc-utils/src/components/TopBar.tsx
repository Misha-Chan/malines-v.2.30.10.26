import { FilePlus2, FolderOpen, Settings2, ShieldCheck } from 'lucide-react';
import { Logo } from './Logo';

export function TopBar({
  onNew,
  onSettings,
  onScenarios,
  version,
  hasScenario,
}: {
  onNew: () => void;
  onSettings: () => void;
  onScenarios: () => void;
  version: string;
  hasScenario: boolean;
}) {
  return (
    <header className="topbar">
      <Logo />
      <div className="topbar-spacer" />
      <div className="topbar-actions">
        <button type="button" className="btn btn-ghost" onClick={onScenarios}>
          <FolderOpen size={16} />
          السيناريوهات
        </button>
        <button type="button" className="btn btn-ghost" onClick={onNew} disabled={!hasScenario}>
          <FilePlus2 size={16} />
          تحليل جديد
        </button>
        <button type="button" className="btn btn-ghost" onClick={onSettings}>
          <Settings2 size={16} />
          الإعدادات
        </button>
      </div>
      <div className="topbar-meta" title="التطبيق يعمل محليًا">
        <ShieldCheck size={15} />
        <span dir="ltr">v{version || '0.1.0'}</span>
      </div>
    </header>
  );
}
