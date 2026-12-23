import type { CSSProperties } from "react";
import type { ComponentDefinition, PageDefinition, ResponsiveLayout } from "@/lib/model";

export type LayoutMode = "free" | "row" | "column" | "grid" | "block";
export type SizeMode = "fixed" | "fill" | "hug" | "percentage";

export interface PageLayoutSettings {
  waterFlow: boolean;
  scrolling: boolean;
  sheetHeight: number;
  showViewportGuides: boolean;
}

export const DEFAULT_PAGE_LAYOUT: PageLayoutSettings = {
  waterFlow: false,
  scrolling: false,
  sheetHeight: 900,
  showViewportGuides: true
};

/**
 * Writes layout settings to a page. The page schema is strict: it mirrors
 * waterFlow, scrolling and sheetHeight at the top level, while
 * showViewportGuides is only valid inside layoutSettings. Do not spread the
 * settings object onto the page.
 */
export function withPageLayoutSettings(page: PageDefinition, settings: PageLayoutSettings): PageDefinition {
  return {
    ...page,
    waterFlow: settings.waterFlow,
    scrolling: settings.scrolling,
    sheetHeight: settings.sheetHeight,
    layoutSettings: settings
  };
}

export const DEFAULT_RESPONSIVE_LAYOUT: ResponsiveLayout = {
  mode: "column",
  widthMode: "fill",
  heightMode: "hug",
  width: 100,
  height: 200,
  x: 0,
  y: 0,
  gap: 16,
  padding: 16,
  columns: 3,
  minColumnWidth: 240,
  wrap: true,
  alignItems: "stretch",
  justifyContent: "start"
};

export const CONTAINER_TYPES = new Set([
  "container", "div", "section", "header", "footer", "main", "article", "aside", "nav", "navigation", "grid", "flexRow", "flexColumn", "flex-row", "flex-column", "form"
]);

export function acceptsChildren(type: string): boolean {
  return CONTAINER_TYPES.has(type);
}

/**
 * True when a parent arranges its own children (rows, columns, grids), so
 * their saved x/y is ignored. Children of "free" parents keep x/y.
 */
export function usesAutoLayout(component: ComponentDefinition | undefined): boolean {
  if (component?.type === "form") return (component.formLayout ?? "free") !== "free";
  if (component?.type === "container") {
    return (component.responsiveLayout?.mode ?? component.layoutMode ?? component.direction) !== "free";
  }
  return false;
}

/**
 * Lets a sized container grow with its children, like a normal div, instead of
 * letting them spill out of a fixed height. The saved height is the minimum.
 */
export function growWithChildren(component: ComponentDefinition, style: CSSProperties): CSSProperties {
  if (component.type !== "container" || !usesAutoLayout(component) || typeof style.height !== "number") return style;
  return { ...style, height: "auto", minHeight: style.height, display: "grid", gridTemplateColumns: "minmax(0, 1fr)" };
}

export function getDefaultLayout(type: string): ResponsiveLayout {
  const base = { ...DEFAULT_RESPONSIVE_LAYOUT };
  switch (type) {
    case "header": case "footer": case "navigation": case "nav": case "flexRow": case "flex-row":
      return { ...base, mode: "row", alignItems: "center", justifyContent: "space-between", minHeight: 64 };
    case "grid":
      return { ...base, mode: "grid", columns: 3, minColumnWidth: 240, gap: 24 };
    case "section": case "main":
      return { ...base, mode: "column", minHeight: 200, padding: 24 };
    case "form":
      return { ...base, mode: "column", gap: 16, padding: 16 };
    case "div": case "container": case "article": case "aside": case "flexColumn": case "flex-column":
      return { ...base, mode: "column", minHeight: 100 };
    default:
      return { ...base, mode: "block", widthMode: "hug", heightMode: "hug", padding: 0, gap: 0 };
  }
}

export function resolveSize(mode: SizeMode, value: number): string {
  switch (mode) {
    case "fill": return "100%";
    case "hug": return "auto";
    case "percentage": return `${Math.max(0, Math.min(100, value))}%`;
    default: return `${Math.max(1, value)}px`;
  }
}

export function getContainerStyle(layout: ResponsiveLayout, waterFlow: boolean): CSSProperties {
  const base: CSSProperties = {
    position: "relative", boxSizing: "border-box", minWidth: 0, maxWidth: "100%",
    minHeight: layout.minHeight, padding: layout.padding, gap: layout.gap,
    alignItems: layout.alignItems, justifyContent: layout.justifyContent,
    overflowWrap: "anywhere"
  };
  switch (layout.mode) {
    case "row": return { ...base, display: "flex", flexDirection: "row", flexWrap: waterFlow || layout.wrap ? "wrap" : "nowrap" };
    case "column": return { ...base, display: "flex", flexDirection: "column", flexWrap: "nowrap" };
    case "grid": return {
      ...base, display: "grid",
      gridTemplateColumns: waterFlow
        ? `repeat(auto-fit, minmax(min(100%, ${Math.max(40, layout.minColumnWidth)}px), 1fr))`
        : `repeat(${Math.max(1, layout.columns)}, minmax(0, 1fr))`,
      gridAutoRows: "auto", rowGap: layout.rowGap ?? layout.gap, columnGap: layout.columnGap ?? layout.gap
    };
    default: return { ...base, display: "block" };
  }
}

export function getElementStyle(layout: ResponsiveLayout, parentMode: LayoutMode, waterFlow: boolean): CSSProperties {
  const freePosition = parentMode === "free";
  const style: CSSProperties = {
    boxSizing: "border-box", position: freePosition ? "absolute" : "relative",
    width: resolveSize(layout.widthMode, layout.width), height: resolveSize(layout.heightMode, layout.height),
    minWidth: layout.minWidth ?? 0,
    maxWidth: layout.maxWidth ? `min(100%, ${layout.maxWidth}px)` : "100%",
    minHeight: layout.minHeight, overflowWrap: "anywhere"
  };
  if (freePosition) return { ...style, left: layout.x, top: layout.y };
  if (parentMode === "row") {
    if (layout.widthMode === "fill") { style.width = "auto"; style.flex = waterFlow ? "1 1 min(100%, 240px)" : "1 1 0%"; }
    else style.flex = "0 1 auto";
  }
  if (parentMode === "column") { style.flexShrink = 0; if (layout.widthMode === "fill") style.width = "100%"; }
  if (parentMode === "grid") { style.minWidth = 0; style.maxWidth = "100%"; if (layout.widthMode === "fill") style.width = "100%"; }
  return style;
}
