"use client";

import { useEffect, useState } from "react";
import type { PageLayoutSettings } from "@/lib/layout/responsive-layout";

export default function CanvasLayoutControls({ settings, deviceWidth, deviceHeight, onChange }: {
  settings: PageLayoutSettings; deviceWidth: number; deviceHeight: number; onChange: (next: PageLayoutSettings) => void;
}) {
  const [heightText, setHeightText] = useState(String(settings.sheetHeight));
  useEffect(() => setHeightText(String(settings.sheetHeight)), [settings.sheetHeight]);
  const patch = (changes: Partial<PageLayoutSettings>) => onChange({ ...settings, ...changes });
  const commitHeight = () => {
    const numeric = Number(heightText);
    const sheetHeight = Number.isFinite(numeric) ? Math.max(deviceHeight, Math.min(100000, Math.round(numeric))) : settings.sheetHeight;
    setHeightText(String(sheetHeight));
    patch({ sheetHeight });
  };
  return <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
    <span className="whitespace-nowrap">{deviceWidth} × {deviceHeight}</span>
    <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.waterFlow} onChange={(e) => patch({ waterFlow: e.target.checked })} />Water Flow</label>
    <label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.scrolling} onChange={(e) => patch({ scrolling: e.target.checked, sheetHeight: e.target.checked ? Math.max(deviceHeight, settings.sheetHeight) : settings.sheetHeight })} />Scroll</label>
    {settings.scrolling && <><label className="flex items-center gap-1.5">Height <input aria-label="Sheet height" className="w-24 rounded border px-1.5 py-1" type="number" min={deviceHeight} max={100000} step={10} value={heightText} onChange={(e) => { setHeightText(e.target.value); const n = Number(e.target.value); if (Number.isInteger(n) && n >= deviceHeight && n <= 100000) patch({ sheetHeight: n }); }} onBlur={commitHeight} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }} />px</label><button type="button" className="rounded border px-2 py-1 text-indigo-700 hover:bg-indigo-50" onClick={() => patch({ sheetHeight: Math.min(100000, settings.sheetHeight + deviceHeight) })}>+ Screen</button><label className="flex items-center gap-1.5"><input type="checkbox" checked={settings.showViewportGuides} onChange={(e) => patch({ showViewportGuides: e.target.checked })} />Guides</label></>}
  </div>;
}
