import type { Tool } from '../model/types';

interface StatusBarProps {
  lon: number;
  lat: number;
  zoom: number;
  provinces: number;
  land: number;
  sea: number;
  regions: number;
  tool: Tool;
  selectedName: string | null;
}

const toolHints: Record<Tool, string> = {
  select: 'اختيار: انقر مقاطعة، اسحب رأساً لتعديله، انقر مزدوجاً على الحد لإضافة رأس.',
  polygon: 'رسم: انقر لإضافة نقطة، انقر على النقطة الأولى أو Enter للإنهاء، Backspace للحذف.',
  pan: 'تحريك: اسحب الخريطة. عجلة الفأرة للتكبير والتصغير.',
};

export function StatusBar({
  lon,
  lat,
  zoom,
  provinces,
  land,
  sea,
  regions,
  tool,
  selectedName,
}: StatusBarProps) {
  return (
    <footer className="statusbar">
      <div className="statusbar-coords" dir="ltr">
        {lon.toFixed(4)}°, {lat.toFixed(4)}°
      </div>
      <div className="statusbar-separator" />
      <div className="statusbar-stat">مقاطعات: {provinces}</div>
      <div className="statusbar-stat">بر: {land}</div>
      <div className="statusbar-stat">بحر: {sea}</div>
      <div className="statusbar-stat">مناطق: {regions}</div>
      <div className="statusbar-separator" />
      <div className="statusbar-zoom" dir="ltr">
        {zoom.toFixed(2)} px/°
      </div>
      {selectedName && (
        <>
          <div className="statusbar-separator" />
          <div className="statusbar-selected">{selectedName}</div>
        </>
      )}
      <div className="statusbar-hint">{toolHints[tool]}</div>
    </footer>
  );
}
