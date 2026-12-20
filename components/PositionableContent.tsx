"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode
} from "react";

import {
  defaultPosition,
  hasPositionWidth,
  type ComponentPosition,
  type PositionableComponent
} from "@/lib/model";

import {
  calculateAxisPosition,
  guideLocation,
  type AlignmentGuide
} from "@/lib/alignment";

interface Props {
  component: PositionableComponent;
  children: ReactNode;
  editing: boolean;
  selected: boolean;
  onSelect?: () => void;
  onChange?: (position: ComponentPosition) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  initialLeft: number;
  initialTop: number;
  frameWidth: number;
  frameHeight: number;
  contentWidth: number;
  contentHeight: number;
}

export default function PositionableContent({
  component,
  children,
  editing,
  selected,
  onSelect,
  onChange
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [active, setActive] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [verticalGuide, setVerticalGuide] =
    useState<AlignmentGuide>(null);
  const [horizontalGuide, setHorizontalGuide] =
    useState<AlignmentGuide>(null);
  const [coordinates, setCoordinates] = useState({
    x: 0,
    y: 0
  });

  const position =
    component.position ?? defaultPosition(component);
  const positioned = Boolean(component.position);

  useEffect(() => {
    if (!selected || !positioned) {
      setActive(false);
      setDragging(false);
      dragRef.current = null;
      setVerticalGuide(null);
      setHorizontalGuide(null);
    }
  }, [selected, positioned]);

  function clearGuides() {
    setVerticalGuide(null);
    setHorizontalGuide(null);
  }

  function activate() {
    if (!editing || !onChange) return;

    onSelect?.();

    if (!component.position) {
      onChange(defaultPosition(component));
    }

    setActive(true);

    requestAnimationFrame(() => {
      contentRef.current?.focus();
    });
  }

  function startDrag(
    event: PointerEvent<HTMLDivElement>
  ) {
    if (!editing || !active || event.button !== 0) {
      return;
    }

    const frame = frameRef.current;
    const content = contentRef.current;

    if (!frame || !content) return;

    event.preventDefault();
    event.stopPropagation();
    content.focus();

    const frameRect = frame.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      initialLeft: contentRect.left - frameRect.left,
      initialTop: contentRect.top - frameRect.top,
      frameWidth: frameRect.width,
      frameHeight: frameRect.height,
      contentWidth: contentRect.width,
      contentHeight: contentRect.height
    };

    content.setPointerCapture(event.pointerId);
    setDragging(true);
    setCoordinates({
      x: Math.round(contentRect.left - frameRect.left),
      y: Math.round(contentRect.top - frameRect.top)
    });
  }

  function moveDrag(
    event: PointerEvent<HTMLDivElement>
  ) {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId ||
      !onChange
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;

    const snapping = position.snap && !event.altKey;

    const horizontal = calculateAxisPosition(
      drag.initialLeft + deltaX,
      drag.frameWidth,
      drag.contentWidth,
      snapping
    );

    const vertical = calculateAxisPosition(
      drag.initialTop + deltaY,
      drag.frameHeight,
      drag.contentHeight,
      snapping
    );

    setVerticalGuide(horizontal.guide);
    setHorizontalGuide(vertical.guide);

    setCoordinates({
      x: horizontal.pixels,
      y: vertical.pixels
    });

    onChange({
      ...position,
      x: horizontal.percentage,
      y: vertical.percentage
    });
  }

  function stopDrag(
    event: PointerEvent<HTMLDivElement>
  ) {
    const drag = dragRef.current;

    if (!drag) return;

    if (drag.pointerId !== event.pointerId) {
      return;
    }

    event.stopPropagation();

    if (
      event.currentTarget.hasPointerCapture(
        event.pointerId
      )
    ) {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    }

    dragRef.current = null;
    setDragging(false);
    clearGuides();
  }

  function handleKeyboard(
    event: KeyboardEvent<HTMLDivElement>
  ) {
    if (!active || !editing || !onChange) return;

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();

      dragRef.current = null;
      setDragging(false);
      setActive(false);
      clearGuides();
      return;
    }

    const keys = [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown"
    ];

    if (!keys.includes(event.key)) return;

    event.preventDefault();
    event.stopPropagation();

    const frame = frameRef.current;
    const content = contentRef.current;

    if (!frame || !content) return;

    const frameRect = frame.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    const step = event.shiftKey ? 10 : 1;

    let x = contentRect.left - frameRect.left;
    let y = contentRect.top - frameRect.top;

    if (event.key === "ArrowLeft") x -= step;
    if (event.key === "ArrowRight") x += step;
    if (event.key === "ArrowUp") y -= step;
    if (event.key === "ArrowDown") y += step;

    const horizontal = calculateAxisPosition(
      x,
      frameRect.width,
      contentRect.width,
      false
    );

    const vertical = calculateAxisPosition(
      y,
      frameRect.height,
      contentRect.height,
      false
    );

    onChange({
      ...position,
      x: horizontal.percentage,
      y: vertical.percentage
    });

    setCoordinates({
      x: horizontal.pixels,
      y: vertical.pixels
    });
  }

  /*
   * Existing components remain in their original
   * flow layout until positioning is enabled.
   */
  if (!positioned) {
    if (!editing) {
      return <>{children}</>;
    }

    return (
      <div
        className="cursor-default"
        title="Double-click to position content"
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          activate();
        }}
      >
        <div className="pointer-events-none">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={frameRef}
      data-testid={`position-frame-${component.id}`}
      className={[
        "relative min-w-0",
        editing && active
          ? "zyntax-position-frame"
          : ""
      ].join(" ")}
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gridTemplateRows: "1fr",
        minHeight: position.frameHeight
      }}
      onDoubleClick={(event) => {
        if (!editing) return;
        event.preventDefault();
        event.stopPropagation();
        activate();
      }}
    >
      <div
        ref={contentRef}
        data-testid={`position-content-${component.id}`}
        tabIndex={editing && active ? 0 : undefined}
        className={[
          "relative min-w-0",
          editing && active
            ? "zyntax-position-content"
            : "",
          dragging
            ? "cursor-grabbing"
            : editing && active
              ? "cursor-grab"
              : ""
        ].join(" ")}
        style={{
          gridColumn: 1,
          gridRow: 1,
          alignSelf: "start",
          justifySelf: "start",
          width: hasPositionWidth(component)
            ? `${position.width}%`
            : "fit-content",
          maxWidth: `${position.width}%`,
          left: `${position.x}%`,
          top: `${position.y}%`,
          transform: `translate(-${position.x}%, -${position.y}%)`,
          touchAction:
            editing && active ? "none" : undefined,
          userSelect:
            editing && active ? "none" : undefined,
          zIndex: editing && active ? 5 : 1
        }}
        onPointerDown={editing ? startDrag : undefined}
        onPointerMove={editing ? moveDrag : undefined}
        onPointerUp={editing ? stopDrag : undefined}
        onPointerCancel={editing ? stopDrag : undefined}
        onLostPointerCapture={() => {
          dragRef.current = null;
          setDragging(false);
          clearGuides();
        }}
        onKeyDown={editing ? handleKeyboard : undefined}
      >
        <div
          className={
            editing ? "pointer-events-none" : ""
          }
        >
          {children}
        </div>

        {editing && active && (
          <>
            <span className="zyntax-position-handle -left-1 -top-1" />
            <span className="zyntax-position-handle -right-1 -top-1" />
            <span className="zyntax-position-handle -bottom-1 -left-1" />
            <span className="zyntax-position-handle -bottom-1 -right-1" />
          </>
        )}
      </div>

      {editing && active && verticalGuide && (
        <div
          data-testid="vertical-alignment-guide"
          className="zyntax-guide-vertical"
          style={{
            left: guideLocation(verticalGuide)
          }}
        />
      )}

      {editing && active && horizontalGuide && (
        <div
          data-testid="horizontal-alignment-guide"
          className="zyntax-guide-horizontal"
          style={{
            top: guideLocation(horizontalGuide)
          }}
        />
      )}

      {editing && active && dragging && (
        <div className="zyntax-position-coordinates">
          X: {coordinates.x}px
          <span className="mx-2">·</span>
          Y: {coordinates.y}px
        </div>
      )}

      {editing && active && !dragging && (
        <div className="pointer-events-none absolute bottom-1 right-2 z-10 text-[10px] text-indigo-500">
          Drag to move · Esc to finish
        </div>
      )}
    </div>
  );
}
