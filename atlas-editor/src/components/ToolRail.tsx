import { Eye, EyeOff, Grid3X3, Hand, MousePointer2, PenTool, Waves } from 'lucide-react';
import type { Tool } from '../model/types';

interface ToolRailProps {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  showLabels: boolean;
  onShowLabelsChange: (value: boolean) => void;
  showGrid: boolean;
  onShowGridChange: (value: boolean) => void;
  showSea: boolean;
  onShowSeaChange: (value: boolean) => void;
}

export function ToolRail({
  tool,
  onToolChange,
  showLabels,
  onShowLabelsChange,
  showGrid,
  onShowGridChange,
  showSea,
  onShowSeaChange,
}: ToolRailProps) {
  return (
    <aside className="tool-rail">
      <div className="tool-rail-group">
        <button
          type="button"
          className={`tool-btn ${tool === 'select' ? 'is-active' : ''}`}
          title="اختيار وتحرير الرؤوس (V)"
          onClick={() => onToolChange('select')}
        >
          <MousePointer2 size={19} />
          <span>V</span>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === 'polygon' ? 'is-active' : ''}`}
          title="رسم مقاطعة (P)"
          onClick={() => onToolChange('polygon')}
        >
          <PenTool size={19} />
          <span>P</span>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === 'pan' ? 'is-active' : ''}`}
          title="تحريك الخريطة (H أو مسافة)"
          onClick={() => onToolChange('pan')}
        >
          <Hand size={19} />
          <span>H</span>
        </button>
      </div>

      <div className="tool-rail-divider" />

      <div className="tool-rail-group">
        <button
          type="button"
          className={`tool-btn ${showLabels ? 'is-active-soft' : ''}`}
          title={showLabels ? 'إخفاء الأسماء' : 'إظهار الأسماء'}
          onClick={() => onShowLabelsChange(!showLabels)}
        >
          {showLabels ? <Eye size={19} /> : <EyeOff size={19} />}
        </button>
        <button
          type="button"
          className={`tool-btn ${showGrid ? 'is-active-soft' : ''}`}
          title={showGrid ? 'إخفاء الشبكة' : 'إظهار الشبكة'}
          onClick={() => onShowGridChange(!showGrid)}
        >
          <Grid3X3 size={19} />
        </button>
        <button
          type="button"
          className={`tool-btn ${showSea ? 'is-active-soft' : ''}`}
          title={showSea ? 'إخفاء المقاطعات البحرية' : 'إظهار المقاطعات البحرية'}
          onClick={() => onShowSeaChange(!showSea)}
        >
          <Waves size={19} />
        </button>
      </div>
    </aside>
  );
}
