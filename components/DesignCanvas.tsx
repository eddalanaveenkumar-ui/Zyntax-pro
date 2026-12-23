"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject
} from "react";

import { useDroppable } from "@dnd-kit/core";

import PositionableContent from "./PositionableContent";
import StyledContent from "./StyledContent";
import ContainerDropZone from "./layout/ContainerDropZone";
import { containerKeyAtPoint } from "@/lib/layout/container-collision";
import {
  canInsertInto,
  insertIntoContainer,
  siblingAfterPoint
} from "@/lib/layout/container-tree";
import { childLayoutMode, fillsOwnHeight, getFlowChildStyle, growWithChildren, usesAutoLayout } from "@/lib/layout/responsive-layout";

import {
  componentLayoutStyle,
  defaultLayoutFor,
  isPositionable,
  pageBackgroundStyle,
  pageCanvas,
  type ComponentDefinition,
  type ComponentLayout,
  type PageDefinition
} from "@/lib/model";

import {
  createPaletteComponent,
  paletteGroups
} from "@/lib/palette";

import {
  renderRegistered,
  registry,
  type RenderContext
} from "@/lib/registry";

import { snapBounds, type Rect } from "@/lib/alignment";

import { duplicateComponents } from "@/lib/tree";

export type EditorTool = "select" | "hand";

interface Props {
  page: PageDefinition;
  selectedKeys: string[];
  tool: EditorTool;
  zoom: number;
  editingTextKey: string | null;
  fitToken: number;
  frameRef: RefObject<HTMLDivElement | null>;
  onSelect: (keys: string[]) => void;
  onChangeComponents: (
    components: ComponentDefinition[],
    record?: boolean
  ) => void;
  onEditingText: (key: string | null) => void;
  onZoomChange: (zoom: number) => void;
  onSelectionBoxes: (boxes: Record<string, Rect>) => void;
  onContextMenu?: (info: {
    clientX: number;
    clientY: number;
    key: string | null;
  }) => void;
  dropFormKey?: string | null;
}

const quickFieldTypes = new Set([
  "input",
  "textarea",
  "checkbox",
  "checkboxGroup",
  "dropdown",
  "radio",
  "toggle",
  "rating",
  "tags",
  "multiSelect",
  "autocomplete",
  "fileUpload",
  "otp",
  "dateRange"
]);

const quickFieldItems = paletteGroups.flatMap((group) =>
  group.items.filter((item) =>
    quickFieldTypes.has(item.type)
  )
);

function laysOutSideBySide(
  parent: ComponentDefinition | undefined
): boolean {
  if (parent?.type === "form") {
    return (
      parent.formLayout === "horizontal" ||
      parent.formLayout === "grid"
    );
  }

  if (parent?.type !== "container") return false;

  const mode =
    parent.responsiveLayout?.mode ??
    parent.layoutMode ??
    parent.direction;

  return mode === "row" || mode === "grid" || mode === "inline";
}

function componentDepth(components: ComponentDefinition[], component: ComponentDefinition): number {
  let depth = 0;
  let parentKey = component.parent;
  const seen = new Set<string>();
  while (parentKey && !seen.has(parentKey)) {
    seen.add(parentKey);
    depth++;
    parentKey = components.find((item) => item.key === parentKey)?.parent ?? null;
  }
  return depth;
}

type ResizeDirection =
  | "nw"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w";

const resizeDirections: ResizeDirection[] = [
  "nw",
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w"
];

const MIN_SIZE = 8;
const SNAP_TOLERANCE = 6;
const STAGE_MARGIN = 60;
const MAX_HISTORY_TEXT = 5000;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function roundRect(rect: Rect): Rect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  };
}

function sameRectMap(
  a: Record<string, Rect>,
  b: Record<string, Rect>
) {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);

  if (aKeys.length !== bKeys.length) return false;

  for (const key of aKeys) {
    const left = a[key];
    const right = b[key];

    if (!right) return false;

    if (
      Math.abs(left.x - right.x) > 0.5 ||
      Math.abs(left.y - right.y) > 0.5 ||
      Math.abs(left.width - right.width) > 0.5 ||
      Math.abs(left.height - right.height) > 0.5
    ) {
      return false;
    }
  }

  return true;
}

function intersects(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function withLayout(
  component: ComponentDefinition,
  layout: ComponentLayout
): ComponentDefinition {
  const next = { ...component, layout } as ComponentDefinition;

  if ("position" in next) {
    delete (next as { position?: unknown }).position;
  }

  return next;
}

function withEditableText(
  component: ComponentDefinition,
  value: string
): ComponentDefinition {
  if (component.type === "heading" || component.type === "text") {
    return {
      ...component,
      content: value.slice(0, MAX_HISTORY_TEXT)
    };
  }

  if (component.type === "button" || component.type === "badge") {
    return {
      ...component,
      label: value.slice(0, 200)
    };
  }

  return component;
}

function editableText(
  component: ComponentDefinition
): string | null {
  if (component.type === "heading" || component.type === "text") {
    return component.content;
  }

  if (component.type === "button" || component.type === "badge") {
    return component.label;
  }

  return null;
}

function isTextEditable(component: ComponentDefinition) {
  return editableText(component) !== null;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;

  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

/*
 * Top-level selected keys: drop keys whose ancestor is also
 * selected, so dragging a group does not move children twice.
 */
function topLevelKeys(
  components: ComponentDefinition[],
  keys: string[]
): string[] {
  const selected = new Set(keys);
  const byKey = new Map(
    components.map((component) => [component.key, component])
  );

  return keys.filter((key) => {
    let parent = byKey.get(key)?.parent ?? null;

    while (parent !== null) {
      if (selected.has(parent)) return false;

      parent = byKey.get(parent)?.parent ?? null;
    }

    return true;
  });
}

interface StartItem {
  key: string;
  layout: ComponentLayout;
  originX: number;
  originY: number;
  frameX: number;
  frameY: number;
}

export default function DesignCanvas({
  page,
  selectedKeys,
  tool,
  zoom,
  editingTextKey,
  fitToken,
  frameRef,
  onSelect,
  onChangeComponents,
  onEditingText,
  onZoomChange,
  onSelectionBoxes,
  onContextMenu,
  dropFormKey
}: Props) {
  const components = page.components;
  const canvas = pageCanvas(page);
  const scale = zoom;

  const scrollRef = useRef<HTMLDivElement>(null);
  const nodeElements = useRef(
    new Map<string, HTMLDivElement>()
  );
  const componentsRef = useRef(components);
  const zoomRef = useRef(zoom);
  const selectedKeysRef = useRef(selectedKeys);
  const toolRef = useRef(tool);
  const editingTextRef = useRef(editingTextKey);
  const spaceRef = useRef(false);
  const centerOnNextZoomRef = useRef(false);
  const zoomAnchorRef = useRef<{
    clientX: number;
    clientY: number;
    pageX: number;
    pageY: number;
  } | null>(null);
  const previousZoomRef = useRef(zoom);
  const textRecordedRef = useRef(false);
  const dragStateRef = useRef<{ moved: boolean } | null>(
    null
  );

  const [selectionBoxes, setSelectionBoxes] = useState<
    Record<string, Rect>
  >({});
  const [hover, setHover] = useState<{
    key: string;
    box: Rect;
  } | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(
    null
  );
  const [guides, setGuides] = useState<{
    vertical: number[];
    horizontal: number[];
  }>({ vertical: [], horizontal: [] });
  const [marquee, setMarquee] = useState<Rect | null>(
    null
  );
  const [panning, setPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [textDraft, setTextDraft] = useState("");
  const [dropTargetKey, setDropTargetKey] = useState<
    string | null
  >(null);
  // Items lifted out of an auto layout so they can follow the pointer.
  const [liftedKeys, setLiftedKeys] = useState<string[]>([]);
  const [fieldMenuOpen, setFieldMenuOpen] = useState(false);
  const [fieldSearch, setFieldSearch] = useState("");

  const selectedForm =
    selectedKeys.length === 1
      ? components.find(
          (component) =>
            component.key === selectedKeys[0] &&
            component.type === "form"
        )
      : undefined;

  useEffect(() => {
    setFieldMenuOpen(false);
    setFieldSearch("");
  }, [selectedKeys.join(",")]);

  const { setNodeRef, isOver } = useDroppable({
    id: "canvas",
    data: { kind: "canvas", parent: null, componentKey: null, depth: -1 }
  });

  componentsRef.current = components;
  zoomRef.current = zoom;
  selectedKeysRef.current = selectedKeys;
  toolRef.current = tool;
  editingTextRef.current = editingTextKey;

  const pageFlows =
    page.layoutSettings?.waterFlow ?? page.waterFlow ?? false;

  const context: RenderContext = {
    editing: true,
    waterFlow: pageFlows,
    text: (value) => value,
    run: () => {},
    selectedKeys,
    selectComponent: (key) => onSelect([key]),
    updateComponent: (updated) => {
      const next = componentsRef.current.map((item) =>
        item.key === updated.key ? updated : item
      );
      commit(next, true);
    }
  };

  function commit(
    next: ComponentDefinition[],
    record: boolean
  ) {
    if (next === componentsRef.current) return;

    componentsRef.current = next;
    onChangeComponents(next, record);
  }

  function frameOrigin() {
    const rect = frameRef.current?.getBoundingClientRect();

    return {
      left: rect?.left ?? 0,
      top: rect?.top ?? 0
    };
  }

  // True when a parent (or the page) arranges its children itself.
  function flowsChildren(parentKey: string | null) {
    return parentKey === null
      ? pageFlows
      : usesAutoLayout(
          componentsRef.current.find(
            (component) => component.key === parentKey
          )
        );
  }

  function parentOriginInFrame(parentKey: string | null) {
    if (!parentKey) return { x: 0, y: 0 };

    const parent = componentsRef.current.find(
      (component) => component.key === parentKey
    );

    const element = nodeElements.current.get(parentKey);

    if (!parent || !element) return { x: 0, y: 0 };

    const frame = frameOrigin();

    // Children are positioned from inside the container's own border.
    const content =
      parent.type === "container"
        ? element.querySelector("[data-layout-mode]")
        : null;

    if (content) {
      const box = content.getBoundingClientRect();

      return {
        x: (box.left - frame.left) / scale + content.clientLeft,
        y: (box.top - frame.top) / scale + content.clientTop
      };
    }

    const rect = element.getBoundingClientRect();

    return {
      x:
        (rect.left - frame.left) / scale +
        parent.padding,
      y:
        (rect.top - frame.top) / scale +
        parent.padding
    };
  }

  /*
   * Measure a node in page frame coordinates. Layout nodes use
   * their wrapper box; flow nodes use the tight pixel box of
   * the rendered control (not the full-width row), unless the
   * whole wrapper is asked for.
   */
  function measureBox(
    component: ComponentDefinition,
    wrapper = false
  ): Rect | null {
    const element = nodeElements.current.get(
      component.key
    );

    if (!element) return null;

    let target: Element = element;

    if (!component.layout && !wrapper) {
      const visual = element.querySelector(
        "[data-visual-root]"
      );

      if (visual) target = visual;
    }

    const frame = frameOrigin();
    const rect = target.getBoundingClientRect();

    if (rect.width === 0 && rect.height === 0) {
      return null;
    }

    return {
      x: (rect.left - frame.left) / scale,
      y: (rect.top - frame.top) / scale,
      width: rect.width / scale,
      height: rect.height / scale
    };
  }

  /*
   * The box a flow item needs to look the same once it is free:
   * the control itself, not the full-width row it sits in.
   */
  function measureFlowItem(
    component: ComponentDefinition
  ): Rect | null {
    const wrapper = measureBox(component, true);
    const control = nodeElements.current
      .get(component.key)
      ?.querySelector(".zyntax-styled > *");

    if (
      !wrapper ||
      !control ||
      component.layout ||
      registry[component.type].acceptsChildren
    ) {
      return wrapper;
    }

    const frame = frameOrigin();
    const rect = control.getBoundingClientRect();
    const { padding } = component;

    if (rect.width === 0 || rect.height === 0) return wrapper;

    return {
      x: (rect.left - frame.left) / scale - padding,
      y: (rect.top - frame.top) / scale - padding,
      width: rect.width / scale + padding * 2,
      height: rect.height / scale + padding * 2
    };
  }

  function layoutFromMeasurement(
    component: ComponentDefinition
  ): ComponentLayout | null {
    if (component.layout) {
      return { ...component.layout };
    }

    const box = measureBox(component);

    if (!box) return null;

    const origin = parentOriginInFrame(
      component.parent
    );

    return {
      x: box.x - origin.x,
      y: box.y - origin.y,
      width: box.width,
      height: box.height
    };
  }

  // Keep selection boxes in sync with the live DOM.
  useLayoutEffect(() => {
    const next: Record<string, Rect> = {};

    for (const key of selectedKeys) {
      const component = components.find(
        (item) => item.key === key
      );

      if (!component) continue;

      const box = measureBox(component);

      if (box) next[key] = roundRect(box);
    }

    setSelectionBoxes((current) =>
      sameRectMap(current, next) ? current : next
    );

    onSelectionBoxes(next);

    if (hoverKey && !selectedKeys.includes(hoverKey)) {
      const component = components.find(
        (item) => item.key === hoverKey
      );

      const box = component
        ? measureBox(component)
        : null;

      if (component && box) {
        const rounded = roundRect(box);

        setHover((current) =>
          current &&
          current.key === hoverKey &&
          sameRectMap(
            { box: current.box },
            { box: rounded }
          )
            ? current
            : { key: hoverKey, box: rounded }
        );
      } else {
        setHover(null);
      }
    } else {
      setHover(null);
    }
  });

  useEffect(() => {
    componentsRef.current = components;
  }, [components]);

  function fit() {
    const container = scrollRef.current;

    if (!container) return;

    const availableWidth = container.clientWidth - 140;
    const availableHeight =
      container.clientHeight - 140;

    if (availableWidth <= 0 || availableHeight <= 0) {
      return;
    }

    const next = clamp(
      Math.round(
        Math.min(
          availableWidth / canvas.width,
          availableHeight / canvas.height,
          1
        ) * 100
      ) / 100,
      0.1,
      1
    );

    zoomAnchorRef.current = null;

    if (Math.abs(next - zoomRef.current) < 0.001) {
      container.scrollLeft =
        (container.scrollWidth - container.clientWidth) /
        2;
      container.scrollTop = pageScrollEnabled
        ? 0
        : (container.scrollHeight - container.clientHeight) / 2;
      return;
    }

    centerOnNextZoomRef.current = true;
    onZoomChange(next);
  }

  useEffect(() => {
    const timer = window.setTimeout(fit, 0);

    return () => window.clearTimeout(timer);
    // Fit when the page changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.key, canvas.width, canvas.height]);

  useEffect(() => {
    if (fitToken > 0) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitToken]);

  useLayoutEffect(() => {
    const container = scrollRef.current;

    if (!container) return;

    const previous = previousZoomRef.current;

    if (previous === zoom) return;

    previousZoomRef.current = zoom;

    if (centerOnNextZoomRef.current) {
      centerOnNextZoomRef.current = false;
      zoomAnchorRef.current = null;

      container.scrollLeft =
        (container.scrollWidth - container.clientWidth) /
        2;
      container.scrollTop = pageScrollEnabled
        ? 0
        : (container.scrollHeight - container.clientHeight) / 2;

      return;
    }

    const anchor = zoomAnchorRef.current;
    const frameRect =
      frameRef.current?.getBoundingClientRect();

    if (anchor && frameRect) {
      zoomAnchorRef.current = null;

      const anchorClientX =
        frameRect.left + anchor.pageX * zoom;
      const anchorClientY =
        frameRect.top + anchor.pageY * zoom;

      container.scrollLeft +=
        anchorClientX - anchor.clientX;
      container.scrollTop +=
        anchorClientY - anchor.clientY;

      return;
    }

    const ratio = zoom / previous;

    container.scrollLeft =
      (container.scrollLeft + container.clientWidth / 2) *
        ratio -
      container.clientWidth / 2;

    container.scrollTop =
      (container.scrollTop + container.clientHeight / 2) *
        ratio -
      container.clientHeight / 2;
  }, [zoom]);

  // Keep the draft text in sync when inline editing starts.
  useEffect(() => {
    if (!editingTextKey) return;

    const component = componentsRef.current.find(
      (item) => item.key === editingTextKey
    );

    if (!component) return;

    const value = editableText(component);

    if (value !== null) {
      setTextDraft(value);
      textRecordedRef.current = false;
    }
  }, [editingTextKey]);

  // Ctrl + wheel zoom.
  useEffect(() => {
    const container = scrollRef.current;

    if (!container) return;

    function handleWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;

      event.preventDefault();

      const current = zoomRef.current;
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;

      const next = clamp(
        Math.round(current * factor * 100) / 100,
        0.1,
        4
      );

      if (next === current) return;

      const rect = frameRef.current?.getBoundingClientRect();

      if (rect) {
        zoomAnchorRef.current = {
          clientX: event.clientX,
          clientY: event.clientY,
          pageX: (event.clientX - rect.left) / current,
          pageY: (event.clientY - rect.top) / current
        };
      }

      centerOnNextZoomRef.current = false;
      onZoomChange(next);
    }

    container.addEventListener("wheel", handleWheel, {
      passive: false
    });

    return () => {
      container.removeEventListener("wheel", handleWheel);
    };
  }, [onZoomChange]);

  // Space to pan, arrow keys to nudge.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return;

      if (
        event.code === "Space" &&
        !spaceRef.current &&
        !editingTextRef.current
      ) {
        spaceRef.current = true;
        setSpacePressed(true);
        event.preventDefault();
        return;
      }

      const arrows = [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown"
      ];

      if (!arrows.includes(event.key)) return;

      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const keys = topLevelKeys(
        componentsRef.current,
        selectedKeysRef.current
      );

      if (keys.length === 0) return;

      event.preventDefault();

      const step = event.shiftKey ? 10 : 1;

      const dx =
        event.key === "ArrowLeft"
          ? -step
          : event.key === "ArrowRight"
            ? step
            : 0;

      const dy =
        event.key === "ArrowUp"
          ? -step
          : event.key === "ArrowDown"
            ? step
            : 0;

      let changed = false;

      const keySet = new Set(keys);

      const next = componentsRef.current.map(
        (component) => {
          if (!keySet.has(component.key)) {
            return component;
          }

          if (component.layout?.locked) {
            return component;
          }

          if (!component.visible) return component;

          const layout = layoutFromMeasurement(
            component
          );

          if (!layout) return component;

          changed = true;

          return withLayout(component, {
            ...layout,
            x: layout.x + dx,
            y: layout.y + dy
          });
        }
      );

      if (changed) commit(next, true);
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") {
        spaceRef.current = false;
        setSpacePressed(false);
      }
    }

    function handleBlur() {
      spaceRef.current = false;
      setSpacePressed(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startItemFor(
    component: ComponentDefinition
  ): StartItem | null {
    const origin = parentOriginInFrame(
      component.parent
    );
    const flows = flowsChildren(component.parent);

    if (component.layout && !flows) {
      return {
        key: component.key,
        layout: { ...component.layout },
        originX: origin.x,
        originY: origin.y,
        frameX: origin.x + component.layout.x,
        frameY: origin.y + component.layout.y
      };
    }

    const box = flows
      ? measureFlowItem(component)
      : measureBox(component);

    if (!box) return null;

    return {
      key: component.key,
      layout: {
        ...component.layout,
        x: box.x - origin.x,
        y: box.y - origin.y,
        width: box.width,
        height: box.height
      },
      originX: origin.x,
      originY: origin.y,
      frameX: box.x,
      frameY: box.y
    };
  }

  function frameBoundsFor(
    parentKey: string | null
  ): { width: number; height: number } | null {
    if (parentKey === null) {
      return {
        width: canvas.width,
        height: canvas.height
      };
    }

    const parent = componentsRef.current.find(
      (component) => component.key === parentKey
    );

    if (!parent) return null;

    if (parent.layout) {
      return {
        width: parent.layout.width,
        height: parent.layout.height
      };
    }

    const box = measureBox(parent);

    return box
      ? { width: box.width, height: box.height }
      : null;
  }

  function siblingTargets(
    component: ComponentDefinition,
    keys: Set<string>
  ): Rect[] {
    const origin = parentOriginInFrame(
      component.parent
    );

    const targets: Rect[] = [];
    const flows = flowsChildren(component.parent);

    for (const other of componentsRef.current) {
      if (
        other.parent !== component.parent ||
        keys.has(other.key) ||
        !other.visible
      ) {
        continue;
      }

      if (other.layout && !flows) {
        targets.push({
          x: other.layout.x,
          y: other.layout.y,
          width: other.layout.width,
          height: other.layout.height
        });
      } else {
        const box = measureBox(other);

        if (box) {
          targets.push({
            x: box.x - origin.x,
            y: box.y - origin.y,
            width: box.width,
            height: box.height
          });
        }
      }
    }

    return targets;
  }

  /*
   * The sibling a dropped item goes in front of, or null to go
   * last, inside a parent that arranges its own children.
   */
  function dropPosition(
    parentKey: string | null,
    event: PointerEvent,
    dragged: Set<string>
  ): string | null {
    const parent = componentsRef.current.find(
      (component) => component.key === parentKey
    );
    const frame = frameOrigin();

    const siblings = componentsRef.current.flatMap((component) => {
      if (
        component.parent !== parentKey ||
        dragged.has(component.key)
      ) {
        return [];
      }

      const box = measureBox(component, true);

      return box ? [{ key: component.key, box }] : [];
    });

    return siblingAfterPoint(
      siblings,
      {
        x: (event.clientX - frame.left) / scale,
        y: (event.clientY - frame.top) / scale
      },
      laysOutSideBySide(parent)
    );
  }

  function beginDrag(
    event: ReactPointerEvent<HTMLDivElement>,
    keys: string[],
    primaryKey: string
  ) {
    const startX = event.clientX;
    const startY = event.clientY;
    const startFrame = frameOrigin();

    const beforeDrag = componentsRef.current;

    let current = beforeDrag;
    let dragKeys = topLevelKeys(current, keys);
    let items: StartItem[] = [];

    for (const component of current) {
      if (dragKeys.includes(component.key)) {
        const item = startItemFor(component);

        if (item) items.push(item);
      }
    }

    if (items.length === 0) return;

    if (event.altKey) {
      const sourceComponents = current;
      const clones = duplicateComponents(
        sourceComponents,
        dragKeys,
        { offset: 0 }
      );

      if (clones.length > 0) {
        const cloneKeys = new Set(
          clones.map((item) => item.key)
        );

        const cloneRoots = clones.filter(
          (item) =>
            item.parent === null ||
            !cloneKeys.has(item.parent)
        );

        const paired = cloneRoots
          .map((clone, index) => {
            const source = items[index];

            return source
              ? withLayout(clone, {
                  ...source.layout
                })
              : null;
          })
          .filter(
            (item): item is ComponentDefinition =>
              item !== null
          );

        if (paired.length === items.length) {
          const rootCloneKeys = new Set(
            cloneRoots.map((root) => root.key)
          );

          const childClones = clones.filter(
            (clone) => !rootCloneKeys.has(clone.key)
          );

          current = [
            ...sourceComponents,
            ...paired,
            ...childClones
          ];

          dragKeys = paired.map((item) => item.key);
          items = paired.map((item, index) => ({
            ...items[index],
            key: item.key
          }));

          commit(current, true);
        }
      }
    }

    const sourceByKey = new Map(
      current.map((component) => [component.key, component])
    );

    /*
     * A container that arranges its children ignores their x/y,
     * so those children move to the page while they are dragged.
     */
    const lifted = new Set(
      items
        .filter((item) =>
          flowsChildren(sourceByKey.get(item.key)?.parent ?? null)
        )
        .map((item) => item.key)
    );

    items = items.map((item) =>
      lifted.has(item.key)
        ? {
            ...item,
            layout: {
              ...item.layout,
              ...roundRect({
                ...item.layout,
                x: item.frameX,
                y: item.frameY
              })
            },
            originX: 0,
            originY: 0
          }
        : item
    );

    const primary =
      items.find((item) => item.key === primaryKey) ??
      items[0];

    const primarySource = sourceByKey.get(primary.key);

    if (!primarySource) return;

    const primaryComponent: ComponentDefinition = lifted.has(
      primary.key
    )
      ? { ...primarySource, parent: null }
      : primarySource;

    const dragKeySet = new Set(items.map((item) => item.key));
    const itemByKey = new Map(
      items.map((item) => [item.key, item])
    );

    const origin = {
      x: primary.originX,
      y: primary.originY
    };

    const parentBounds = frameBoundsFor(
      primaryComponent.parent
    );

    const targets = siblingTargets(
      primaryComponent,
      dragKeySet
    );

    let moved = false;

    // The parent for a drop here: a container, null for the
    // page, or undefined when the drop is not allowed.
    function parentAt(
      event: PointerEvent
    ): string | null | undefined {
      const target = containerKeyAtPoint(
        event.clientX,
        event.clientY,
        (element) =>
          items.some((item) =>
            nodeElements.current.get(item.key)?.contains(element)
          )
      );

      const components = componentsRef.current;

      return items.every((item) => {
        const component = components.find(
          (candidate) => candidate.key === item.key
        );

        return (
          component !== undefined &&
          canInsertInto(components, component, target)
        );
      })
        ? target
        : undefined;
    }

    function handleMove(moveEvent: PointerEvent) {
      // Measured against the canvas, which can shift mid-drag
      // when it scrolls or a notice above it closes.
      const frame = frameOrigin();
      const rawDx =
        (moveEvent.clientX - startX - frame.left + startFrame.left) /
        scale;
      const rawDy =
        (moveEvent.clientY - startY - frame.top + startFrame.top) /
        scale;

      if (!moved) {
        if (
          Math.abs(moveEvent.clientX - startX) < 2 &&
          Math.abs(moveEvent.clientY - startY) < 2
        ) {
          return;
        }

        moved = true;
        setLiftedKeys([...lifted]);
      }

      const desired = {
        x: primary.layout.x + rawDx,
        y: primary.layout.y + rawDy,
        width: primary.layout.width,
        height: primary.layout.height
      };

      const snapped = snapBounds(
        desired,
        targets,
        parentBounds,
        SNAP_TOLERANCE / scale,
        !moveEvent.altKey
      );

      const offsetX = snapped.x - desired.x;
      const offsetY = snapped.y - desired.y;

      const base = componentsRef.current;

      let next = base.map((component) => {
        const item = itemByKey.get(component.key);

        if (!item) return component;

        const source = lifted.has(component.key)
          ? { ...component, parent: null }
          : component;

        return withLayout(source, {
          ...item.layout,
          x: Math.round(
            item.layout.x + rawDx + offsetX
          ),
          y: Math.round(
            item.layout.y + rawDy + offsetY
          )
        });
      });

      // Keep lifted items above everything else on the page.
      if (lifted.size > 0) {
        next = [
          ...next.filter((component) => !lifted.has(component.key)),
          ...next.filter((component) => lifted.has(component.key))
        ];
      }

      setGuides({
        vertical: snapped.vertical.map(
          (value) => value + origin.x
        ),
        horizontal: snapped.horizontal.map(
          (value) => value + origin.y
        )
      });

      commit(next, !moved || !dragStateRef.current?.moved);
      dragStateRef.current = { moved: true };

      setDropTargetKey(parentAt(moveEvent) ?? null);
    }

    function handleUp(upEvent: PointerEvent) {
      window.removeEventListener(
        "pointermove",
        handleMove
      );
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener(
        "pointercancel",
        handleUp
      );

      dragStateRef.current = null;
      setGuides({ vertical: [], horizontal: [] });
      setDropTargetKey(null);
      setLiftedKeys([]);

      // A plain click must never change the parent.
      if (!moved) return;

      if (upEvent.type === "pointercancel") {
        commit(beforeDrag, false);
        return;
      }

      const target = parentAt(upEvent);

      if (target === undefined) {
        // Lifted items have no free position to stay at.
        if (lifted.size > 0) commit(beforeDrag, false);
        return;
      }

      const arriving = items.filter(
        (item) =>
          lifted.has(item.key) ||
          sourceByKey.get(item.key)?.parent !== target
      );

      if (arriving.length === 0) return;

      const flows = flowsChildren(target);
      const newOrigin = parentOriginInFrame(target);

      const before = flows
        ? dropPosition(target, upEvent, dragKeySet)
        : null;

      let next = componentsRef.current;

      for (const item of arriving) {
        const component = next.find(
          (candidate) => candidate.key === item.key
        );

        if (!component) continue;

        const source = sourceByKey.get(item.key);
        const live = component.layout ?? item.layout;

        let layout: ComponentLayout | undefined = {
          ...live,
          x: Math.round(item.originX + live.x - newOrigin.x),
          y: Math.round(item.originY + live.y - newOrigin.y)
        };

        if (flows) {
          if (target !== null) {
            layout = undefined;
          } else if (source?.parent === null) {
            // Reordered on a flowing page: keep the free position
            // it returns to when Water Flow is turned off.
            layout = source.layout;
          }
        }

        const placed = withLayout(component, live);

        if (layout) placed.layout = layout;
        else delete placed.layout;

        next = insertIntoContainer(next, placed, target, before);
      }

      // The drag already recorded one undo step.
      commit(next, false);
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  }

  function resizeNode(
    component: ComponentDefinition,
    nextLayout: ComponentLayout
  ) {
    const current = componentsRef.current;

    const next = current.map((item) =>
      item.key === component.key
        ? withLayout(item, nextLayout)
        : item
    );

    commit(next, true);
  }

  function beginResize(
    event: ReactPointerEvent<HTMLSpanElement>,
    direction: ResizeDirection,
    key: string
  ) {
    event.preventDefault();
    event.stopPropagation();

    const component = componentsRef.current.find(
      (item) => item.key === key
    );

    const box = selectionBoxes[key];

    if (!component || !box) return;

    if (component.layout?.locked) return;

    const measured = layoutFromMeasurement(component);

    if (!measured) return;

    const start: ComponentLayout = measured;
    const baseComponent: ComponentDefinition = component;

    const startX = event.clientX;
    const startY = event.clientY;

    function handleMove(moveEvent: PointerEvent) {
      const dx = (moveEvent.clientX - startX) / scale;
      const dy = (moveEvent.clientY - startY) / scale;

      let width = start.width;
      let height = start.height;
      let x = start.x;
      let y = start.y;

      if (direction.includes("e")) width = start.width + dx;
      if (direction.includes("w")) {
        width = start.width - dx;
        x = start.x + dx;
      }
      if (direction.includes("s")) height = start.height + dy;
      if (direction.includes("n")) {
        height = start.height - dy;
        y = start.y + dy;
      }

      if (moveEvent.altKey) {
        // Alt + resize keeps the center fixed.
        if (direction.includes("e")) {
          width = start.width + dx * 2;
        }

        if (direction.includes("w")) {
          width = start.width - dx * 2;
        }

        if (direction.includes("s")) {
          height = start.height + dy * 2;
        }

        if (direction.includes("n")) {
          height = start.height - dy * 2;
        }
      }

      if (
        moveEvent.shiftKey &&
        direction.length === 2 &&
        start.width > 0 &&
        start.height > 0
      ) {
        const scaleW = width / start.width;
        const scaleH = height / start.height;

        const factor =
          Math.abs(scaleW - 1) > Math.abs(scaleH - 1)
            ? scaleW
            : scaleH;

        width = start.width * factor;
        height = start.height * factor;
      }

      const clampedWidth = Math.max(
        MIN_SIZE,
        Math.round(width)
      );
      const clampedHeight = Math.max(
        MIN_SIZE,
        Math.round(height)
      );

      if (moveEvent.altKey) {
        if (direction.includes("e")) {
          x = start.x - (clampedWidth - start.width) / 2;
        }

        if (direction.includes("w")) {
          x =
            start.x + start.width -
            (clampedWidth + start.width) / 2;
        }

        if (direction.includes("s")) {
          y = start.y - (clampedHeight - start.height) / 2;
        }

        if (direction.includes("n")) {
          y =
            start.y + start.height -
            (clampedHeight + start.height) / 2;
        }
      } else {
        if (direction.includes("w")) {
          x = start.x + start.width - clampedWidth;
        }

        if (direction.includes("n")) {
          y = start.y + start.height - clampedHeight;
        }
      }

      const latest =
        componentsRef.current.find(
          (item) => item.key === key
        ) ?? baseComponent;

      resizeNode(latest, {
        x: Math.round(x),
        y: Math.round(y),
        width: clampedWidth,
        height: clampedHeight,
        rotation: latest.layout?.rotation ?? start.rotation,
        zIndex: latest.layout?.zIndex ?? start.zIndex,
        locked: latest.layout?.locked ?? start.locked
      });
    }

    function handleUp() {
      window.removeEventListener(
        "pointermove",
        handleMove
      );
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener(
        "pointercancel",
        handleUp
      );
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  }

  function handleNodePointerDown(
    event: ReactPointerEvent<HTMLDivElement>,
    component: ComponentDefinition
  ) {
    if (event.button !== 0) return;

    if (
      toolRef.current !== "select" ||
      spaceRef.current
    ) {
      return;
    }

    if (editingTextRef.current === component.key) {
      return;
    }

    event.stopPropagation();

    if (event.shiftKey) {
      const current = selectedKeysRef.current;

      onSelect(
        current.includes(component.key)
          ? current.filter((key) => key !== component.key)
          : [...current, component.key]
      );

      return;
    }

    let nextSelection = selectedKeysRef.current;

    if (!nextSelection.includes(component.key)) {
      nextSelection = [component.key];
      onSelect(nextSelection);
    }

    if (component.layout?.locked || !component.visible) {
      return;
    }

    beginDrag(event, nextSelection, component.key);
  }

  function handleDoubleClick(
    event: ReactMouseEvent<HTMLDivElement>,
    component: ComponentDefinition
  ) {
    if (toolRef.current !== "select") return;

    event.stopPropagation();
    event.preventDefault();

    if (!isTextEditable(component)) return;

    onSelect([component.key]);
    onEditingText(component.key);
  }

  function handleBackgroundPointerDown(
    event: ReactPointerEvent<HTMLDivElement>
  ) {
    if (event.button === 2) return;

    const wantsPan =
      toolRef.current === "hand" ||
      spaceRef.current ||
      event.button === 1;

    if (wantsPan) {
      event.preventDefault();

      const container = scrollRef.current;

      if (!container) return;

      const startX = event.clientX;
      const startY = event.clientY;
      const startLeft = container.scrollLeft;
      const startTop = container.scrollTop;

      setPanning(true);

      function handleMove(moveEvent: PointerEvent) {
        container!.scrollLeft =
          startLeft - (moveEvent.clientX - startX);
        container!.scrollTop =
          startTop - (moveEvent.clientY - startY);
      }

      function handleUp() {
        window.removeEventListener(
          "pointermove",
          handleMove
        );
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener(
          "pointercancel",
          handleUp
        );

        setPanning(false);
      }

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener(
        "pointercancel",
        handleUp
      );

      return;
    }

    if (event.button !== 0) return;

    const frame = frameOrigin();
    const start = {
      x: (event.clientX - frame.left) / scale,
      y: (event.clientY - frame.top) / scale
    };

    const addToSelection = event.shiftKey;
    const initialSelection = selectedKeysRef.current;

    setMarquee({
      x: start.x,
      y: start.y,
      width: 0,
      height: 0
    });

    function handleMove(moveEvent: PointerEvent) {
      const current = {
        x: (moveEvent.clientX - frame.left) / scale,
        y: (moveEvent.clientY - frame.top) / scale
      };

      setMarquee({
        x: Math.min(start.x, current.x),
        y: Math.min(start.y, current.y),
        width: Math.abs(current.x - start.x),
        height: Math.abs(current.y - start.y)
      });
    }

    function handleUp(moveEvent: PointerEvent) {
      window.removeEventListener(
        "pointermove",
        handleMove
      );
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener(
        "pointercancel",
        handleUp
      );

      setMarquee(null);

      const current = {
        x: (moveEvent.clientX - frame.left) / scale,
        y: (moveEvent.clientY - frame.top) / scale
      };

      const rect = {
        x: Math.min(start.x, current.x),
        y: Math.min(start.y, current.y),
        width: Math.abs(current.x - start.x),
        height: Math.abs(current.y - start.y)
      };

      if (rect.width < 3 && rect.height < 3) {
        if (!addToSelection) onSelect([]);
        return;
      }

      const hits: string[] = [];

      for (const component of componentsRef.current) {
        if (!component.visible) continue;

        const box = measureBox(component);

        if (box && intersects(rect, box)) {
          hits.push(component.key);
        }
      }

      onSelect(
        addToSelection
          ? [...new Set([...initialSelection, ...hits])]
          : hits
      );
    }

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  }

  function updateText(value: string) {
    const key = editingTextRef.current;

    if (!key) return;

    setTextDraft(value);

    const next = componentsRef.current.map(
      (component) =>
        component.key === key
          ? withEditableText(component, value)
          : component
    );

    commit(next, !textRecordedRef.current);
    textRecordedRef.current = true;
  }

  function finishTextEditing() {
    onEditingText(null);
  }

  function addChildToForm(
    formKey: string,
    itemId: string
  ) {
    const current = componentsRef.current;
    const form = current.find(
      (component) => component.key === formKey
    );

    if (!form) return;

    const created = createPaletteComponent(
      itemId,
      current,
      formKey
    );

    if (!created) return;

    const auto = usesAutoLayout(form);
    let placed = created;

    if (!auto) {
      const siblings = current.filter(
        (component) => component.parent === formKey
      );

      const base = defaultLayoutFor(
        created.type,
        form.padding,
        form.padding + siblings.length * 78
      );

      const width = Math.max(
        80,
        (form.layout?.width ?? 360) -
          form.padding * 2
      );

      placed = withLayout(created, {
        ...base,
        width,
        x: siblings.length === 0 ? form.padding : base.x
      });
    }

    commit([...current, placed], true);
    onSelect([placed.key]);
    onEditingText(null);
  }

  function renderLevel(parent: string | null): ReactNode {
    return components
      .filter((component) => component.parent === parent)
      .map((component) => renderNode(component));
  }

  function renderNode(component: ComponentDefinition) {
    const acceptsChildren =
      registry[component.type].acceptsChildren;

    const children = acceptsChildren
      ? renderLevel(component.key)
      : null;

    const registered = renderRegistered(
      component,
      context,
      children
    );

    const styled = (
      <StyledContent component={component} editing>
        {registered}
      </StyledContent>
    );

    const legacyPositioned =
      isPositionable(component) &&
      !component.layout &&
      Boolean(component.position);

    const content = legacyPositioned ? (
      <PositionableContent
        component={component}
        editing={false}
        selected={false}
      >
        {styled}
      </PositionableContent>
    ) : (
      styled
    );

    const parentComponent = component.parent
      ? components.find(
          (item) => item.key === component.parent
        )
      : undefined;

    const parentAuto = component.parent
      ? usesAutoLayout(parentComponent)
      : pageFlows && !liftedKeys.includes(component.key);

    const isFormNode = component.type === "form";
    const dropHighlight =
      dropTargetKey === component.key ||
      (isFormNode && dropFormKey === component.key);

    const layout = parentAuto ? undefined : component.layout;
    const isEditingText =
      editingTextKey === component.key &&
      isTextEditable(component);

    const style: CSSProperties = layout
      ? {
          ...growWithChildren(
            component,
            componentLayoutStyle(layout) ?? {}
          ),
          padding: component.padding,
          margin: 0,
          visibility: component.visible
            ? undefined
            : "hidden",
          touchAction: "none"
        }
      : {
          margin: component.margin,
          padding: component.padding,
          minWidth: 0,
          position: "relative",
          ...(parentAuto
            ? getFlowChildStyle(
                component,
                childLayoutMode(parentComponent, pageFlows),
                pageFlows
              )
            : {}),
          // Hidden items take no space in Preview either.
          ...(component.visible ? {} : { display: "none" }),
          touchAction: "none"
        };

    return (
      <div
        key={component.key}
        ref={(element) => {
          if (element) {
            nodeElements.current.set(
              component.key,
              element
            );
          } else {
            nodeElements.current.delete(component.key);
          }
        }}
        data-node-key={component.key}
        data-form-node={isFormNode ? component.key : undefined}
        data-container-key={acceptsChildren ? component.key : undefined}
        data-drop-container={acceptsChildren ? "true" : undefined}
        data-testid={`component-${component.id}`}
        className={[
          "zyntax-canvas-node",
          layout ? "zyntax-canvas-layout" : "",
          dropHighlight ? "zyntax-form-drop-active" : ""
        ]
          .filter(Boolean)
          .join(" ")}
        style={style}
        onPointerDown={(event) =>
          handleNodePointerDown(event, component)
        }
        onDoubleClick={(event) =>
          handleDoubleClick(event, component)
        }
        onPointerEnter={(event) => {
          if (toolRef.current !== "select") return;

          event.stopPropagation();
          setHoverKey(component.key);
        }}
        onPointerLeave={(event) => {
          event.stopPropagation();

          setHoverKey((current) =>
            current === component.key ? null : current
          );
        }}
        onContextMenu={(event) => {
          if (!onContextMenu) return;

          event.preventDefault();
          event.stopPropagation();

          if (!selectedKeysRef.current.includes(component.key)) {
            onSelect([component.key]);
          }

          onContextMenu({
            clientX: event.clientX,
            clientY: event.clientY,
            key: component.key
          });
        }}
      >
        <div
          data-visual-root
          // Same rule as the Renderer, so the canvas matches Preview.
          className={
            fillsOwnHeight(component, parentAuto)
              ? "zyntax-node-fill"
              : undefined
          }
          style={{ position: "relative" }}
        >
          {acceptsChildren ? (
            <ContainerDropZone
              componentKey={component.key}
              componentType={component.type}
              depth={componentDepth(components, component)}
              empty={!components.some((item) => item.parent === component.key)}
              style={{ width: "100%" }}
            >
              {content}
            </ContainerDropZone>
          ) : content}

          {isFormNode && dropHighlight && (
            <div className="zyntax-form-indicator">
              Drop an input here
            </div>
          )}
        </div>

        {isEditingText && (
          <div
            className="zyntax-inline-edit"
            onPointerDown={(event) =>
              event.stopPropagation()
            }
            onDoubleClick={(event) =>
              event.stopPropagation()
            }
          >
            {component.type === "heading" ||
            component.type === "text" ? (
              <textarea
                autoFocus
                aria-label="Edit text"
                className="zyntax-inline-field"
                style={{
                  fontSize:
                    component.design?.fontSize ??
                    component.size
                }}
                value={textDraft}
                onFocus={(event) => {
                  textRecordedRef.current = false;
                  event.currentTarget.select();
                }}
                onChange={(event) =>
                  updateText(event.target.value)
                }
                onBlur={finishTextEditing}
                onKeyDown={(event) => {
                  if (
                    event.key === "Escape" ||
                    (event.key === "Enter" &&
                      (event.ctrlKey || event.metaKey))
                  ) {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
              />
            ) : (
              <input
                autoFocus
                aria-label="Edit label"
                className="zyntax-inline-field"
                value={textDraft}
                onFocus={(event) => {
                  textRecordedRef.current = false;
                  event.currentTarget.select();
                }}
                onChange={(event) =>
                  updateText(event.target.value)
                }
                onBlur={finishTextEditing}
                onKeyDown={(event) => {
                  if (
                    event.key === "Escape" ||
                    event.key === "Enter"
                  ) {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  const cursor =
    panning
      ? "grabbing"
      : tool === "hand" || spacePressed
        ? "grab"
        : "default";

  const pageScrollEnabled = page.layoutSettings?.scrolling ?? page.scrolling ?? false;
  const pageSheetHeight = page.layoutSettings?.sheetHeight ?? page.sheetHeight ?? canvas.height;
  const positionedContentHeight = page.components.reduce((max, component) => {
    if (component.parent || !component.layout) return max;
    return Math.max(max, component.layout.y + component.layout.height + component.margin);
  }, canvas.height);
  const autoGrowHeight = page.autoGrow === false ? pageSheetHeight : Math.max(pageSheetHeight, positionedContentHeight);
  const designHeight = pageScrollEnabled ? Math.max(canvas.height, autoGrowHeight) : canvas.height;
  const showViewportGuides = page.layoutSettings?.showViewportGuides ?? pageScrollEnabled;
  const viewportCount = Math.ceil(designHeight / canvas.height);
  const stageWidth = canvas.width * scale + STAGE_MARGIN * 2;
  const stageHeight = designHeight * scale + STAGE_MARGIN * 2;

  return (
    <div
      ref={(element) => {
        scrollRef.current = element;
        setNodeRef(element);
      }}
      data-testid="canvas"
      className={[
        "relative min-h-0 flex-1 overflow-auto bg-slate-200",
        isOver ? "zyntax-canvas-drop" : ""
      ].join(" ")}
      style={{
        cursor,
        userSelect: panning ? "none" : undefined,
        backgroundImage:
          "radial-gradient(#cbd5e1 1px, transparent 1px)",
        backgroundSize: "20px 20px"
      }}
      onPointerDown={handleBackgroundPointerDown}
      onContextMenu={(event) => {
        if (!onContextMenu) return;

        event.preventDefault();
        onContextMenu({
          clientX: event.clientX,
          clientY: event.clientY,
          key: null
        });
      }}
    >
      <div
        className="relative"
        style={{
          width: stageWidth,
          height: stageHeight
        }}
      >
        <div
          ref={frameRef}
          data-canvas-frame
          data-sheet-selected={selectedKeys.length === 0}
          className="zyntax-canvas-frame absolute bg-white shadow-md"
          style={{
            left: STAGE_MARGIN,
            top: STAGE_MARGIN,
            width: canvas.width,
            height: designHeight,
            overflow: pageScrollEnabled ? "visible" : "hidden",
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            ...pageBackgroundStyle(page.background),
            // The sheet is selected when no component is.
            outline:
              selectedKeys.length === 0
                ? `${2 / scale}px solid #4f46e5`
                : undefined
          }}
        >
          {renderLevel(null)}

          {pageScrollEnabled && showViewportGuides && Array.from({ length: viewportCount }, (_, index) => (
            <div key={`viewport-${index}`} aria-hidden="true" className="pointer-events-none absolute left-0 right-0 z-[100000] border border-dashed border-indigo-400/70" style={{ top: index * canvas.height, height: Math.min(canvas.height, designHeight - index * canvas.height) }}>
              <span className="absolute left-1 top-1 rounded bg-indigo-50/95 px-2 py-1 text-[10px] font-medium text-indigo-700">{index === 0 ? "Device viewport" : `Screen ${index + 1}`} · {canvas.width} × {Math.min(canvas.height, designHeight - index * canvas.height)}px{designHeight - index * canvas.height < canvas.height ? " · Partial" : ""}</span>
            </div>
          ))}
          {pageScrollEnabled && showViewportGuides && <div aria-hidden="true" className="pointer-events-none absolute left-0 right-0 z-[100001] border-t-2 border-dashed border-violet-500" style={{ top: canvas.height }}><span className="absolute right-2 top-1 rounded bg-violet-100 px-2 py-1 text-[10px] text-violet-700">End of first screen · {canvas.height}px</span></div>}

          {guides.vertical.map((value, index) => (
            <div
              key={`v-${value}-${index}`}
              data-testid="vertical-alignment-guide"
              className="zyntax-snap-guide zyntax-snap-guide-v"
              style={{ left: value }}
            />
          ))}

          {guides.horizontal.map((value, index) => (
            <div
              key={`h-${value}-${index}`}
              data-testid="horizontal-alignment-guide"
              className="zyntax-snap-guide zyntax-snap-guide-h"
              style={{ top: value }}
            />
          ))}

          {hover &&
            !selectedKeys.includes(hover.key) && (
              <div
                className="zyntax-hover-box"
                style={{
                  left: hover.box.x,
                  top: hover.box.y,
                  width: hover.box.width,
                  height: hover.box.height
                }}
              />
            )}

          {selectedKeys.map((key) => {
            const box = selectionBoxes[key];

            if (!box) return null;

            const single = selectedKeys.length === 1;

            const component = components.find(
              (item) => item.key === key
            );

            const locked = Boolean(
              component?.layout?.locked
            );

            return (
              <div
                key={`selection-${key}`}
                data-testid="selection-box"
                className="zyntax-selection-box"
                style={{
                  left: box.x,
                  top: box.y,
                  width: box.width,
                  height: box.height
                }}
              >
                {single && (
                  <span className="zyntax-size-label">
                    {Math.round(box.width)} ×{" "}
                    {Math.round(box.height)}
                  </span>
                )}

                {single &&
                  !locked &&
                  !usesAutoLayout(
                    components.find(
                      (item) =>
                        item.key ===
                        component?.parent
                    )
                  ) &&
                  resizeDirections.map((direction) => (
                    <span
                      key={direction}
                      data-testid={`resize-${direction}`}
                      className={`zyntax-resize-handle zyntax-resize-${direction}`}
                      onPointerDown={(event) =>
                        beginResize(
                          event,
                          direction,
                          key
                        )
                      }
                    />
                  ))}
              </div>
            );
          })}

          {selectedForm &&
            selectionBoxes[selectedForm.key] && (
              <div
                className="zyntax-form-quick"
                style={{
                  left: selectionBoxes[selectedForm.key].x,
                  top: Math.max(
                    4,
                    selectionBoxes[selectedForm.key].y - 42
                  )
                }}
                onPointerDown={(event) =>
                  event.stopPropagation()
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setFieldMenuOpen((value) => !value)
                  }
                >
                  + Add field
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addChildToForm(
                      selectedForm.key,
                      "button"
                    );
                    setFieldMenuOpen(false);
                  }}
                >
                  + Add button
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addChildToForm(
                      selectedForm.key,
                      "text"
                    );
                    setFieldMenuOpen(false);
                  }}
                >
                  + Add content
                </button>

                {fieldMenuOpen && (
                  <div className="zyntax-form-field-menu">
                    <input
                      autoFocus
                      className="field px-2 py-1 text-xs"
                      placeholder="Search inputs..."
                      value={fieldSearch}
                      onChange={(event) =>
                        setFieldSearch(event.target.value)
                      }
                    />

                    <div className="max-h-56 overflow-y-auto">
                      {quickFieldItems
                        .filter((item) =>
                          item.label
                            .toLowerCase()
                            .includes(
                              fieldSearch.toLowerCase()
                            )
                        )
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`form-add-${item.id}`}
                            onClick={() => {
                              addChildToForm(
                                selectedForm.key,
                                item.id
                              );
                              setFieldMenuOpen(false);
                            }}
                          >
                            {item.label}
                          </button>
                        ))}

                      {quickFieldItems.filter((item) =>
                        item.label
                          .toLowerCase()
                          .includes(
                            fieldSearch.toLowerCase()
                          )
                      ).length === 0 && (
                        <p className="px-2 py-1 text-[11px] text-slate-400">
                          No matching inputs.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

          {marquee && (
            <div
              className="zyntax-marquee"
              style={{
                left: marquee.x,
                top: marquee.y,
                width: marquee.width,
                height: marquee.height
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
