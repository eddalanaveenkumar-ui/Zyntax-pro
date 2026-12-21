"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { PageLayoutSettings } from "@/lib/layout/responsive-layout";

export default function ResponsiveCanvas({ deviceWidth, deviceHeight, zoom, settings, children, onCanvasClick }: {
  deviceWidth: number; deviceHeight: number; zoom: number; settings: PageLayoutSettings; children: ReactNode; onCanvasClick?: () => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState(deviceHeight);
  const scale = Math.max(0.1, Math.min(4, zoom));
  const requestedHeight = settings.scrolling ? Math.max(deviceHeight, settings.sheetHeight) : deviceHeight;
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || typeof ResizeObserver === "undefined") return;
    const measure = () => setMeasuredHeight(Math.ceil(Math.max(sheet.offsetHeight, sheet.scrollHeight)));
    const observer = new ResizeObserver(measure);
    observer.observe(sheet);
    measure();
    return () => observer.disconnect();
  }, [deviceWidth, deviceHeight, requestedHeight, settings.scrolling, settings.waterFlow]);
  const actualHeight = settings.scrolling ? Math.max(requestedHeight, measuredHeight) : deviceHeight;
  const viewportCount = Math.ceil(actualHeight / deviceHeight);
  return <div className="zy-canvas-scroll-area"><div className="zy-canvas-workspace"><div className="zy-canvas-scaled-boundary" style={{ width: deviceWidth * scale, height: actualHeight * scale }}>
    <div className="zy-canvas-sheet" style={{ width: deviceWidth, minHeight: requestedHeight, height: settings.scrolling ? "auto" : deviceHeight, transform: `scale(${scale})`, transformOrigin: "top left" }}>
      <div ref={sheetRef} className="zy-canvas-content" style={{ width: "100%", minHeight: requestedHeight, height: settings.scrolling ? "auto" : deviceHeight, display: settings.waterFlow ? "flex" : "block", flexDirection: settings.waterFlow ? "column" : undefined, overflow: settings.scrolling ? "visible" : "hidden" }} onClick={(event) => { if (event.target === event.currentTarget) onCanvasClick?.(); }}>{children}</div>
      {settings.showViewportGuides && <div className="zy-viewport-overlay" aria-hidden="true">{Array.from({ length: viewportCount }, (_, index) => { const top = index * deviceHeight; const height = Math.min(deviceHeight, actualHeight - top); return <div key={index} className="zy-viewport-guide" style={{ top, height, borderWidth: `${1.5 / scale}px` }}><span className="zy-viewport-label" style={{ transform: `scale(${1 / scale})`, transformOrigin: "top left" }}>{index === 0 ? "Device viewport" : `Screen ${index + 1}`} · {deviceWidth} × {height}px{height < deviceHeight ? " · Partial" : ""}</span></div>; })}</div>}
      {settings.scrolling && settings.showViewportGuides && <div className="zy-fold-indicator" style={{ top: deviceHeight }}><span style={{ transform: `scale(${1 / scale})`, transformOrigin: "right center" }}>End of first screen · {deviceHeight}px</span></div>}
    </div></div></div></div>;
}
