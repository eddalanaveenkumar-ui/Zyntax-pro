import type { CSSProperties } from "react";
import type { ResponsiveLayout } from "@/lib/model";
import { getContainerStyle, getDefaultLayout } from "./responsive-layout";

export function containerStyleFor(type: string, layout?: ResponsiveLayout, waterFlow = false): CSSProperties {
  return getContainerStyle(layout ?? getDefaultLayout(type), waterFlow);
}
