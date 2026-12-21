"use client";

import { useDroppable } from "@dnd-kit/core";
import type { CSSProperties, ReactNode } from "react";

export default function ContainerDropZone({
  componentKey, componentType, depth, children, style, empty = false, disabled = false
}: {
  componentKey: string; componentType: string; depth: number; children?: ReactNode;
  style?: CSSProperties; empty?: boolean; disabled?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `container:${componentKey}`, disabled,
    data: { kind: "container", componentKey, componentType, depth }
  });
  return <div ref={setNodeRef} data-container-key={componentKey} data-container-type={componentType} data-drop-active={isOver} className="zy-container-dropzone" style={{ ...style, minHeight: empty ? Math.max(80, typeof style?.minHeight === "number" ? style.minHeight : 0) : style?.minHeight }}>
    {children}
    {empty && <div className="zy-empty-container"><span className="zy-empty-plus">+</span><span>Drop components here</span></div>}
    {isOver && <div className="zy-drop-highlight" />}
  </div>;
}
