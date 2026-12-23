"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PageLayoutSettings } from "@/lib/layout/responsive-layout";

export default function ResponsivePage({ settings, deviceWidth, deviceHeight, autoGrow = true, background, children }: {
  settings: PageLayoutSettings; deviceWidth: number; deviceHeight: number; autoGrow?: boolean; background?: CSSProperties; children: ReactNode;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(deviceWidth);
  const [contentHeight, setContentHeight] = useState(deviceHeight);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      setViewportWidth(viewport.clientWidth || deviceWidth);
      setContentHeight(Math.max(content.scrollHeight, content.offsetHeight, deviceHeight));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    measure();
    return () => observer.disconnect();
  }, [deviceWidth, deviceHeight, settings.waterFlow, settings.scrolling, settings.sheetHeight]);

  const width = settings.waterFlow ? viewportWidth : deviceWidth;
  const scale = settings.waterFlow ? 1 : Math.min(1, viewportWidth / Math.max(1, deviceWidth));
  const baseHeight = settings.scrolling ? Math.max(deviceHeight, settings.sheetHeight) : deviceHeight;
  const pageHeight = settings.scrolling ? (autoGrow ? Math.max(baseHeight, contentHeight) : baseHeight) : deviceHeight;
  const fittedHeight = settings.scrolling ? pageHeight * scale : pageHeight * scale;

  return <div ref={viewportRef} className="zy-runtime-viewport" data-water-flow={settings.waterFlow} data-scroll={settings.scrolling} style={{ width: "100%", minHeight: "var(--zy-viewport-height, 100dvh)", height: "var(--zy-viewport-height, 100dvh)", overflowX: "hidden", overflowY: settings.scrolling ? "auto" : "hidden", overscrollBehavior: "contain", scrollBehavior: settings.scrolling ? "smooth" : "auto", ...background, ...(background ? { backgroundAttachment: "local" } : {}) }}>
    <div style={{ position: "relative", width: width * scale, height: fittedHeight, minHeight: "100%", marginInline: "auto", overflow: "hidden" }}>
      <div ref={contentRef} className="zy-runtime-content" style={{ width, minHeight: baseHeight, height: settings.scrolling ? "auto" : deviceHeight, position: "relative", boxSizing: "border-box", transform: `scale(${scale})`, transformOrigin: "top left", overflow: settings.scrolling ? "visible" : "hidden" }}>
        {children}
      </div>
    </div>
  </div>;
}
