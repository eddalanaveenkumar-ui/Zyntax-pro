"use client";

import {
  useEffect,
  useRef,
  useState
} from "react";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent
} from "@dnd-kit/core";

import {
  Hand,
  Maximize,
  MousePointer2,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut
} from "lucide-react";

import {
  ComponentIdSchema,
  DefinitionSchema,
  NameSchema,
  PageSchema,
  RouteSchema,
  defaultLayoutFor,
  defaultAuthSettings,
  formatValidationError,
  newPage,
  pageCanvas,
  routeParameters,
  type ApiConfig,
  type AppDefinition,
  type AuthSettings,
  type ComponentDefinition,
  type ComponentType,
  type PageDefinition,
  type ReusableDesign,
  type StoredProject,
  type UiVariable,
  type Workflow
} from "@/lib/model";

import type { Rect } from "@/lib/alignment";

import { registry } from "@/lib/registry";
import { containerCollisionDetection } from "@/lib/layout/container-collision";
import { canInsertInto } from "@/lib/layout/container-tree";

import {
  createPaletteComponent,
  getPaletteItem,
  paletteGroups
} from "@/lib/palette";

import {
  instantiateTemplate,
  templateComponentsForNewPage,
  templateParameters,
  templateRoute,
  type BuiltInTemplate
} from "@/lib/templates";

import {
  arrangeComponent,
  deleteComponent,
  descendants,
  duplicateComponents,
  groupComponents,
  moveComponent,
  pasteComponents,
  reorderComponent,
  ungroupComponent
} from "@/lib/tree";

import {
  command,
  errorMessage
} from "@/lib/api";

import DataPanel from "./DataPanel";
import DesignCanvas, {
  type EditorTool
} from "./DesignCanvas";
import Inspector from "./Inspector";
import LayersPanel from "./LayersPanel";
import PageInspector from "./PageInspector";
import ProjectActions from "./ProjectActions";
import CanvasLayoutControls from "./canvas/CanvasLayoutControls";
import { DEFAULT_PAGE_LAYOUT } from "@/lib/layout/responsive-layout";
import TemplateGallery from "./TemplateGallery";

const collisionDetection: CollisionDetection = containerCollisionDetection;

function PaletteItem({
  itemId,
  add
}: {
  itemId: string;
  add: () => void;
}) {
  const item = getPaletteItem(itemId);

  const {
    setNodeRef,
    listeners,
    attributes,
    isDragging
  } = useDraggable({
    id: `palette:${itemId}`,
    data: {
      source: "palette",
      itemId,
      type: item?.type
    }
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      data-testid={`palette-${itemId}`}
      {...attributes}
      {...listeners}
      onClick={add}
      className={[
        "flex w-full cursor-grab touch-none items-center gap-2",
        "rounded-lg border bg-white px-2.5 py-2 text-left text-xs",
        "hover:border-indigo-400 hover:bg-indigo-50",
        isDragging ? "opacity-40" : ""
      ].join(" ")}
    >
      <span className="text-slate-400">⠿</span>
      {item?.label ?? itemId}
    </button>
  );
}

function containerKeyAtPoint(clientX: number, clientY: number): string | null {
  if (typeof document === "undefined") return null;
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    const node = (element as HTMLElement).closest?.("[data-drop-container='true']");
    const key = node?.getAttribute("data-container-key");
    if (key) return key;
  }
  return null;
}

function formKeyAtPoint(
  clientX: number,
  clientY: number
): string | null {
  if (typeof document === "undefined") return null;

  for (const element of document.elementsFromPoint(
    clientX,
    clientY
  )) {
    const node = (element as HTMLElement).closest?.(
      "[data-form-node]"
    );

    if (node) {
      return node.getAttribute("data-form-node");
    }
  }

  return null;
}

function isAutoLayoutForm(
  component: ComponentDefinition | undefined
): boolean {
  if (!component) return false;
  if (component.type === "form") return component.formLayout === "vertical" || component.formLayout === "horizontal" || component.formLayout === "grid";
  if (component.type === "container") {
    const mode = component.responsiveLayout?.mode ?? component.layoutMode ?? component.direction;
    return mode === "row" || mode === "column" || mode === "grid";
  }
  return false;
}

const canvasPresets = [
  { label: "Desktop HD", width: 1440, height: 900 },
  { label: "Desktop Full HD", width: 1920, height: 1080 },
  { label: "Laptop", width: 1366, height: 768 },
  { label: "Tablet", width: 768, height: 1024 },
  {
    label: "Tablet landscape",
    width: 1024,
    height: 768
  },
  { label: "Mobile", width: 390, height: 844 },
  { label: "Small mobile", width: 360, height: 800 },
  { label: "Large mobile", width: 430, height: 932 }
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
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

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;

  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

export default function Editor({
  initial,
  initialPage
}: {
  initial: StoredProject;
  initialPage?: string;
}) {
  const [definition, setDefinition] = useState(
    initial.definition
  );

  const [revision, setRevision] = useState(initial.revision);

  const [pageKey, setPageKey] = useState(
    initial.definition.pages.find(
      (page) => page.key === initialPage
    )?.key ?? initial.definition.pages[0].key
  );

  const [selectedKeys, setSelectedKeys] = useState<
    string[]
  >([]);

  const [editingTextKey, setEditingTextKey] = useState<
    string | null
  >(null);

  const [tool, setTool] = useState<EditorTool>("select");
  const [zoom, setZoom] = useState(0.75);
  const [fitToken, setFitToken] = useState(0);
  const [scrollSetupOpen, setScrollSetupOpen] = useState(false);
  const [scrollHeightDraft, setScrollHeightDraft] = useState(2700);
  const [scrollAutoGrowDraft, setScrollAutoGrowDraft] = useState(true);
  const [scrollSmoothDraft, setScrollSmoothDraft] = useState(true);

  const [selectionBoxes, setSelectionBoxes] = useState<
    Record<string, Rect>
  >({});

  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    key: string | null;
  } | null>(null);

  const [dragLabel, setDragLabel] = useState("");
  const [paletteDropFormKey, setPaletteDropFormKey] = useState<
    string | null
  >(null);
  const [componentSearch, setComponentSearch] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [, setHistoryVersion] = useState(0);

  const editGeneration = useRef(0);
  const definitionRef = useRef(definition);
  const historyRef = useRef<{
    past: AppDefinition[];
    future: AppDefinition[];
  }>({ past: [], future: [] });

  const lastCoalesceRef = useRef<{
    key: string;
    time: number;
  } | null>(null);

  const frameRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const clipboardRef = useRef<ComponentDefinition[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 }
    })
  );

  const page =
    definition.pages.find((item) => item.key === pageKey) ??
    definition.pages[0];

  const canvas = pageCanvas(page);

  const selectedComponents = selectedKeys
    .map((key) =>
      page.components.find((item) => item.key === key)
    )
    .filter(
      (item): item is ComponentDefinition =>
        Boolean(item)
    );

  const selectedComponent =
    selectedComponents.length === 1
      ? selectedComponents[0]
      : undefined;

  const apis = definition.apis ?? [];
  const variables = definition.variables ?? [];
  const library = definition.library ?? [];

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (!dirty) return;

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warn);

    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("page", page.key);
    window.history.replaceState(null, "", url);
  }, [page.key]);

  function currentPage(): PageDefinition {
    const current = definitionRef.current;

    return (
      current.pages.find((item) => item.key === pageKey) ??
      current.pages[0]
    );
  }

  function applyDefinition(
    next: AppDefinition,
    record = true,
    coalesceKey?: string
  ) {
    const current = definitionRef.current;

    if (next === current) return;

    if (record) {
      const now = Date.now();
      const last = lastCoalesceRef.current;

      const coalesce =
        Boolean(coalesceKey) &&
        last !== null &&
        last.key === coalesceKey &&
        now - last.time < 800;

      if (coalesce) {
        lastCoalesceRef.current = {
          key: coalesceKey!,
          time: now
        };
      } else {
        const past = [...historyRef.current.past, current];

        if (past.length > 100) past.shift();

        historyRef.current = {
          past,
          future: []
        };

        setHistoryVersion((value) => value + 1);

        lastCoalesceRef.current = coalesceKey
          ? { key: coalesceKey, time: now }
          : null;
      }
    }

    definitionRef.current = next;
    editGeneration.current++;
    setDefinition(next);
    setDirty(true);
    setNotice("");
    setError("");
  }

  function changePages(
    pages: PageDefinition[],
    record = true
  ) {
    const current = definitionRef.current;

    applyDefinition(
      {
        ...current,
        pages
      },
      record
    );
  }

  function changeApis(apis: ApiConfig[]) {
    const current = definitionRef.current;

    applyDefinition({ ...current, apis }, true, "apis");
  }

  function changeVariables(variables: UiVariable[]) {
    const current = definitionRef.current;

    applyDefinition(
      { ...current, variables },
      true,
      "variables"
    );
  }

  function changeAuth(auth: AuthSettings) {
    const current = definitionRef.current;

    applyDefinition({ ...current, auth }, true, "auth");
  }

  function changeLibrary(library: ReusableDesign[]) {
    const current = definitionRef.current;

    applyDefinition({ ...current, library });
  }

  function updatePage(nextPage: PageDefinition) {
    const current = definitionRef.current;
    const target = currentPage();

    const parsed = PageSchema.safeParse(nextPage);

    if (!parsed.success) {
      setError(formatValidationError(parsed.error));
      return;
    }

    if (
      current.pages.some(
        (item) =>
          item.key !== target.key &&
          item.route === parsed.data.route
      )
    ) {
      setError("That route is already in use.");
      return;
    }

    const oldRoute = target.route;
    const newRoute = parsed.data.route;

    const remap = (workflow: Workflow | undefined) =>
      workflow?.map((action) =>
        action.type === "navigate" &&
        action.route === oldRoute
          ? { ...action, route: newRoute }
          : action
      );

    const pages = current.pages.map((item) => {
      if (item.key === target.key) return parsed.data;

      if (oldRoute === newRoute) return item;

      return {
        ...item,
        components: item.components.map((component) => {
          if (component.type === "button") {
            return {
              ...component,
              onClick: remap(component.onClick) ?? []
            };
          }

          if (component.type === "form") {
            return {
              ...component,
              onSubmit: remap(component.onSubmit) ?? []
            };
          }

          if (component.onClick) {
            return {
              ...component,
              onClick: remap(component.onClick)
            } as ComponentDefinition;
          }

          return component;
        })
      };
    });

    applyDefinition({ ...current, pages });
  }

  function changeComponents(
    components: ComponentDefinition[],
    record = true,
    coalesceKey?: string
  ) {
    const current = definitionRef.current;
    const target = currentPage();

    applyDefinition(
      {
        ...current,
        pages: current.pages.map((item) =>
          item.key === target.key
            ? { ...item, components }
            : item
        )
      },
      record,
      coalesceKey
    );
  }

  function structuralChange(
    components: ComponentDefinition[],
    record = true,
    coalesceKey?: string
  ): boolean {
    const current = definitionRef.current;
    const target = currentPage();

    const result = PageSchema.safeParse({
      ...target,
      components
    });

    if (!result.success) {
      setError(formatValidationError(result.error));
      return false;
    }

    const pages = current.pages.map((item) =>
      item.key === target.key ? result.data : item
    );

    applyDefinition(
      {
        ...current,
        pages
      },
      record,
      coalesceKey
    );

    return true;
  }

  function undo() {
    const { past, future } = historyRef.current;

    if (past.length === 0) return;

    const previous = past[past.length - 1];

    historyRef.current = {
      past: past.slice(0, -1),
      future: [definitionRef.current, ...future]
    };

    definitionRef.current = previous;
    editGeneration.current++;
    lastCoalesceRef.current = null;

    const validPage =
      previous.pages.find((item) => item.key === pageKey) ??
      previous.pages[0];

    setDefinition(previous);
    setPageKey(validPage.key);
    setSelectedKeys((keys) =>
      keys.filter((key) =>
        validPage.components.some(
          (component) => component.key === key
        )
      )
    );
    setEditingTextKey(null);
    setDirty(true);
    setError("");
    setNotice("");
    setHistoryVersion((value) => value + 1);
  }

  function redo() {
    const { past, future } = historyRef.current;

    if (future.length === 0) return;

    const next = future[0];

    historyRef.current = {
      past: [...past, definitionRef.current],
      future: future.slice(1)
    };

    definitionRef.current = next;
    editGeneration.current++;
    lastCoalesceRef.current = null;

    const validPage =
      next.pages.find((item) => item.key === pageKey) ??
      next.pages[0];

    setDefinition(next);
    setPageKey(validPage.key);
    setSelectedKeys((keys) =>
      keys.filter((key) =>
        validPage.components.some(
          (component) => component.key === key
        )
      )
    );
    setEditingTextKey(null);
    setDirty(true);
    setError("");
    setNotice("");
    setHistoryVersion((value) => value + 1);
  }

  function switchPage(key: string) {
    if (key === page.key) return;

    if (
      dirty &&
      !window.confirm(
        "You have unsaved changes. Switch pages and keep your draft?"
      )
    ) {
      return;
    }

    setPageKey(key);
    setSelectedKeys([]);
    setEditingTextKey(null);
    setSelectionBoxes({});
    setError("");
  }

  function createPage() {
    if (definitionRef.current.pages.length >= 50) {
      setError("A project may have up to 50 pages.");
      return;
    }

    const name = window.prompt("Page name");

    if (name === null) return;

    const parsedName = NameSchema.safeParse(name);

    if (!parsedName.success) {
      setError(formatValidationError(parsedName.error));
      return;
    }

    const suggested =
      "/" +
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const route = window.prompt("Page route", suggested);

    if (route === null) return;

    const parsedRoute = RouteSchema.safeParse(route);

    if (!parsedRoute.success) {
      setError(formatValidationError(parsedRoute.error));
      return;
    }

    const pages = definitionRef.current.pages;
    const shape = parsedRoute.data.replace(
      /:[a-z][A-Za-z0-9_]*/g,
      ":"
    );

    if (
      pages.some(
        (item) =>
          item.route === parsedRoute.data ||
          item.route.replace(/:[a-z][A-Za-z0-9_]*/g, ":") ===
            shape
      )
    ) {
      setError(`The route ${route} already exists.`);
      return;
    }

    const params = routeParameters(parsedRoute.data);
    const samples: Array<{ name: string; sample: string }> = [];

    for (const param of params) {
      const sample = window.prompt(
        `Sample value for ${param}`,
        "101"
      );

      samples.push({ name: param, sample: sample ?? "" });
    }

    const created = newPage(parsedName.data, parsedRoute.data);

    if (samples.length > 0) {
      created.parameters = samples;
    }

    changePages([...pages, created]);
    setPageKey(created.key);
    setSelectedKeys([]);
    setEditingTextKey(null);
  }

  function renamePage() {
    const target = currentPage();
    const name = window.prompt("Page name", target.name);

    if (name === null) return;

    const parsed = NameSchema.safeParse(name);

    if (!parsed.success) {
      setError(formatValidationError(parsed.error));
      return;
    }

    let route = target.route;

    if (target.route !== "/") {
      const entered = window.prompt(
        "Page route",
        target.route
      );

      if (entered === null) return;

      const parsedRoute = RouteSchema.safeParse(entered);

      if (!parsedRoute.success) {
        setError(formatValidationError(parsedRoute.error));
        return;
      }

      if (
        definitionRef.current.pages.some(
          (item) =>
            item.key !== target.key &&
            item.route === parsedRoute.data
        )
      ) {
        setError("That route is already in use.");
        return;
      }

      route = parsedRoute.data;
    }

    const pages = definitionRef.current.pages.map(
      (item) => ({
        ...item,
        ...(item.key === target.key
          ? { name: parsed.data, route }
          : {}),
        components: item.components.map((component) => {
          if (component.type === "button") {
            return {
              ...component,
              onClick: component.onClick.map((action) =>
                action.type === "navigate" &&
                action.route === target.route
                  ? { ...action, route }
                  : action
              )
            };
          }

          if (component.type === "form") {
            return {
              ...component,
              onSubmit: component.onSubmit.map((action) =>
                action.type === "navigate" &&
                action.route === target.route
                  ? { ...action, route }
                  : action
              )
            };
          }

          return component;
        })
      })
    );

    changePages(pages);
  }

  function removePage() {
    const target = currentPage();

    if (target.route === "/") {
      setError("The root page cannot be deleted.");
      return;
    }

    if (
      !window.confirm(
        `Delete "${target.name}"? Navigation actions pointing to it will report a missing page.`
      )
    ) {
      return;
    }

    const current = definitionRef.current;
    const next = current.pages.filter(
      (item) => item.key !== target.key
    );

    applyDefinition({
      ...current,
      pages: next,
      ...(current.startPageKey === target.key
        ? {
            startPageKey: next.find(
              (item) => item.route === "/"
            )?.key
          }
        : {})
    });

    setPageKey(next[0].key);
    setSelectedKeys([]);
    setEditingTextKey(null);
  }

  function setStartupPage() {
    const current = definitionRef.current;
    const target = currentPage();

    applyDefinition({
      ...current,
      startPageKey: target.key
    });

    setNotice(`${target.name} selected as startup page.`);
  }

  function addComponent(
    itemId: string,
    at?: { x: number; y: number },
    parentKey: string | null = null
  ) {
    const components = currentPage().components;
    const item = getPaletteItem(itemId);
    const parent = parentKey
      ? components.find(
          (component) => component.key === parentKey
        )
      : undefined;

    if (parentKey && !parent) return;

    if (
      parent?.type === "form" &&
      item?.type === "form"
    ) {
      setError("Forms cannot be nested inside other forms.");
      return;
    }

    const created = createPaletteComponent(
      itemId,
      components,
      parentKey
    );

    if (!created) return;
    if (parentKey && !canInsertInto([...components, created], created, parentKey)) {
      setError("This component cannot be placed inside that container.");
      return;
    }

    let placed = created;

    if (parent && isAutoLayoutForm(parent)) {
      placed = { ...created } as ComponentDefinition;
      if ("layout" in placed) delete (placed as { layout?: unknown }).layout;
    } else if (parent?.type === "container") {
      placed = { ...created } as ComponentDefinition;
      if ("layout" in placed) delete (placed as { layout?: unknown }).layout;
    } else if (parent && parent.type === "form") {
      const siblings = components.filter(
        (component) => component.parent === parentKey
      );
      const base = defaultLayoutFor(created.type, 0, 0);
      const width = Math.max(
        80,
        (parent.layout?.width ?? 360) - parent.padding * 2
      );
      let x = parent.padding;
      let y = parent.padding + siblings.length * 78;

      if (at && frameRef.current) {
        const frameRect =
          frameRef.current.getBoundingClientRect();

        const node = frameRef.current.querySelector<HTMLElement>(
          `[data-node-key="${parentKey}"]`
        );
        const nodeRect = node?.getBoundingClientRect();

        if (nodeRect) {
          const contentX =
            (nodeRect.left - frameRect.left) / zoom +
            parent.padding;
          const contentY =
            (nodeRect.top - frameRect.top) / zoom +
            parent.padding;

          x = Math.max(
            parent.padding,
            Math.round(at.x - contentX - base.width / 2)
          );
          y = Math.max(
            parent.padding,
            Math.round(at.y - contentY - base.height / 2)
          );
        }
      }

      placed = {
        ...created,
        layout: { ...base, x, y, width }
      } as ComponentDefinition;

      if ("position" in placed) {
        delete (placed as { position?: unknown }).position;
      }
    } else {
      const count = components.length;
      const offset = (count % 8) * 24;
      const base = defaultLayoutFor(
        created.type,
        40 + offset,
        40 + offset
      );
      const maxX = Math.max(0, canvas.width - base.width);
      const maxY = Math.max(
        0,
        canvas.height - base.height
      );
      const layout = at
        ? {
            ...base,
            x: clamp(
              Math.round(at.x - base.width / 2),
              0,
              maxX
            ),
            y: clamp(
              Math.round(at.y - base.height / 2),
              0,
              maxY
            )
          }
        : base;

      placed = {
        ...created,
        layout
      } as ComponentDefinition;

      if ("position" in placed) {
        delete (placed as { position?: unknown }).position;
      }
    }

    if (
      structuralChange([...components, placed])
    ) {
      setSelectedKeys([created.key]);
      setEditingTextKey(null);
    }
  }

  function changeParent(key: string, parent: string | null) {
    const components = currentPage().components;

    if (
      parent &&
      descendants(components, key).has(parent)
    ) {
      setError("A component cannot be placed inside itself.");
      return;
    }

    const moved = components.map((component) => {
      if (component.key !== key) return component;

      const next = {
        ...component,
        parent
      } as ComponentDefinition;

      // Keep the old flow behaviour when the parent changes.
      if ("layout" in next) {
        delete (next as { layout?: unknown }).layout;
      }

      return next;
    });

    structuralChange(moved);
  }

  function handleDragMove(event: DragMoveEvent) {
    const source = event.active.data.current;

    if (!source || source.source !== "palette") return;

    const item = getPaletteItem(
      String(source.itemId ?? "")
    );

    if (item?.type === "form" || source.type === "form") {
      setPaletteDropFormKey(null);
      return;
    }

    const activator = event.activatorEvent as PointerEvent;

    if (typeof activator?.clientX !== "number") return;

    const formKey = formKeyAtPoint(
      activator.clientX + event.delta.x,
      activator.clientY + event.delta.y
    );

    setPaletteDropFormKey(formKey);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragLabel("");
    setPaletteDropFormKey(null);

    if (!event.over) return;

    const source = event.active.data.current;

    if (!source || source.source !== "palette") {
      return;
    }

    const itemId = String(source.itemId ?? source.type);
    const activator = event.activatorEvent as PointerEvent;

    let at: { x: number; y: number } | undefined;
    let parentKey: string | null = null;
    let clientX: number | undefined;
    let clientY: number | undefined;

    if (typeof activator?.clientX === "number") {
      clientX = activator.clientX + event.delta.x;
      clientY = activator.clientY + event.delta.y;
    }

    if (
      clientX !== undefined &&
      clientY !== undefined &&
      frameRef.current
    ) {
      const rect = frameRef.current.getBoundingClientRect();
      const x = (clientX - rect.left) / zoom;
      const y = (clientY - rect.top) / zoom;

      if (
        x >= 0 &&
        y >= 0 &&
        x <= canvas.width &&
        y <= canvas.height
      ) {
        at = { x, y };
      }

      const targetContainer = containerKeyAtPoint(clientX, clientY);
      if (targetContainer) {
        const target = currentPage().components.find((component) => component.key === targetContainer);
        const itemType = getPaletteItem(itemId)?.type ?? source.type;
        if (target && registry[target.type]?.acceptsChildren) {
          if (target.type === "form" && itemType === "form") {
            setError("Forms cannot be nested inside other forms.");
            return;
          }
          parentKey = targetContainer;
        }
      }
      const hitForm = formKeyAtPoint(clientX, clientY);
      if (!parentKey && hitForm) {
        const itemType = getPaletteItem(itemId)?.type ?? source.type;
        if (itemType === "form") {
          setError("Forms cannot be nested inside other forms.");
          return;
        }
        parentKey = hitForm;
      }
    }

    addComponent(itemId, at, parentKey);
  }

  function useTemplate(
    template: BuiltInTemplate,
    mode: "insert" | "page"
  ) {
    const current = definitionRef.current;
    const existingApis = current.apis ?? [];

    if (mode === "page") {
      if (current.pages.length >= 50) {
        setError("A project may have up to 50 pages.");
        return;
      }

      const routeExists = (value: string) => {
        const shape = value.replace(/:[a-z][A-Za-z0-9_]*/g, ":");

        return current.pages.some(
          (item) =>
            item.route === value ||
            item.route.replace(/:[a-z][A-Za-z0-9_]*/g, ":") === shape
        );
      };

      let route = templateRoute(template);

      if (route === "/" && routeExists(route)) {
        route = `/${template.id}`;
      }

      if (routeExists(route)) {
        const base = route.replace(/\/:([a-z][A-Za-z0-9_]*)/g, "-$1");
        let index = 2;
        let candidate = `${base}-${index}`;

        while (routeExists(candidate)) {
          index++;
          candidate = `${base}-${index}`;
        }

        route = candidate;
      }

      const parsedRoute = RouteSchema.safeParse(route);

      if (!parsedRoute.success) {
        setError(formatValidationError(parsedRoute.error));
        return;
      }

      const created = newPage(template.name, parsedRoute.data);
      created.canvas = {
        width: template.width,
        height: template.height
      };

      const params = routeParameters(parsedRoute.data);

      if (params.length > 0) {
        created.parameters = params.map((name) => ({
          name,
          sample: "101"
        }));
      }

      const applied = templateComponentsForNewPage(
        template,
        existingApis
      );

      const pageWithTemplate: PageDefinition = {
        ...created,
        components: applied.components
      };

      const result = DefinitionSchema.safeParse({
        ...current,
        apis: [...existingApis, ...applied.newApis],
        pages: [...current.pages, pageWithTemplate]
      });

      if (!result.success) {
        setError(formatValidationError(result.error));
        return;
      }

      applyDefinition(result.data);
      setPageKey(created.key);
      setSelectedKeys([]);
      setEditingTextKey(null);
      setNotice(`${template.name} page created.`);
      return;
    }

    const target = currentPage();
    const offset = { x: 60, y: 60 };
    const applied = instantiateTemplate(
      template,
      target.components,
      existingApis,
      offset
    );

    const nextPage = {
      ...target,
      components: [...target.components, ...applied.components]
    };

    const parsed = PageSchema.safeParse(nextPage);

    if (!parsed.success) {
      setError(formatValidationError(parsed.error));
      return;
    }

    applyDefinition({
      ...current,
      apis: [...existingApis, ...applied.newApis],
      pages: current.pages.map((item) =>
        item.key === target.key ? parsed.data : item
      )
    });

    setSelectedKeys(
      applied.components
        .filter((component) => component.parent === null)
        .map((component) => component.key)
    );
    setEditingTextKey(null);
    setNotice(`${template.name} inserted.`);
  }

  function saveSelectionAsComponent() {
    if (selectedKeys.length === 0) {
      setError("Select one or more components first.");
      return;
    }

    const name = window.prompt(
      "Component name",
      "MyComponent"
    );

    if (name === null) return;

    const parsedName = NameSchema.safeParse(name);

    if (!parsedName.success) {
      setError(formatValidationError(parsedName.error));
      return;
    }

    const components = currentPage().components;
    const included = new Set<string>();

    for (const key of selectedKeys) {
      for (const item of descendants(components, key)) {
        included.add(item);
      }
    }

    const roots = components.filter((component) =>
      selectedKeys.includes(component.key)
    );

    const boxes: Record<string, Rect> = {};
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const root of roots) {
      const box: Rect =
        selectionBoxes[root.key] ??
        (root.layout
          ? {
              x: root.layout.x,
              y: root.layout.y,
              width: root.layout.width,
              height: root.layout.height
            }
          : {
              x: 40,
              y: 40,
              width: 220,
              height: 80
            });

      boxes[root.key] = box;
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.width);
      maxY = Math.max(maxY, box.y + box.height);
    }

    if (!Number.isFinite(minX)) return;

    const stored = components
      .filter((component) => included.has(component.key))
      .map((component) => {
        const rootBox = boxes[component.key];

        if (!rootBox) return { ...component };

        return {
          ...component,
          layout: {
            ...(component.layout ?? {}),
            x: Math.round(rootBox.x - minX),
            y: Math.round(rootBox.y - minY),
            width: Math.round(rootBox.width),
            height: Math.round(rootBox.height)
          }
        } as ComponentDefinition;
      });

    const design: ReusableDesign = {
      key: crypto.randomUUID(),
      name: parsedName.data,
      width: Math.max(1, Math.round(maxX - minX)),
      height: Math.max(1, Math.round(maxY - minY)),
      components: stored
    };

    changeLibrary([
      ...(definitionRef.current.library ?? []),
      design
    ]);
    setNotice(`"${parsedName.data}" saved to My Components.`);
  }

  function insertLibraryDesign(design: ReusableDesign) {
    const components = currentPage().components;
    const usedIds = new Set(
      components.map((component) => component.id)
    );
    const keyMap = new Map<string, string>();

    for (const component of design.components) {
      keyMap.set(component.key, crypto.randomUUID());
    }

    function freshId(base: string) {
      const stem =
        base.replace(/(?:-copy\d*|\d+)$/, "") || "component";
      let candidate = `${stem}Copy`;
      let index = 1;

      while (usedIds.has(candidate)) {
        index++;
        candidate = `${stem}Copy${index}`;
      }

      usedIds.add(candidate);
      return candidate;
    }

    const shift =
      60 + (components.length % 5) * 20;

    const placed = design.components.map((component) => {
      const next = {
        ...component,
        key: keyMap.get(component.key)!,
        id: freshId(component.id),
        parent: component.parent
          ? keyMap.get(component.parent) ?? null
          : null
      } as ComponentDefinition;

      if (next.layout) {
        (next as { layout?: Record<string, unknown> }).layout =
          {
            ...next.layout,
            x: (next.layout as { x: number }).x + shift,
            y: (next.layout as { y: number }).y + shift
          };
      }

      return next;
    });

    if (structuralChange([...components, ...placed])) {
      setSelectedKeys(
        placed
          .filter((component) => component.parent === null)
          .map((component) => component.key)
      );
      setNotice(`${design.name} inserted.`);
    }
  }

  function removeSelection() {
    const components = currentPage().components;

    if (selectedKeys.length === 0) return;

    let next = components;
    let hasChildren = false;

    for (const key of selectedKeys) {
      if (descendants(components, key).size > 1) {
        hasChildren = true;
      }

      next = deleteComponent(next, key);
    }

    if (
      hasChildren &&
      !window.confirm(
        "Delete the selected components and their children?"
      )
    ) {
      return;
    }

    if (structuralChange(next)) {
      setSelectedKeys([]);
      setEditingTextKey(null);
    }
  }

  function duplicateSelection() {
    const components = currentPage().components;

    if (selectedKeys.length === 0) return;

    const clones = duplicateComponents(
      components,
      selectedKeys
    );

    if (clones.length === 0) return;

    const cloneKeySet = new Set(
      clones.map((item) => item.key)
    );

    const cloneRoots = clones
      .filter(
        (item) =>
          item.parent === null ||
          !cloneKeySet.has(item.parent)
      )
      .map((item) => item.key);

    if (
      structuralChange([...components, ...clones])
    ) {
      setSelectedKeys(cloneRoots);
      setEditingTextKey(null);
    }
  }

  function copySelection() {
    const components = currentPage().components;

    if (selectedKeys.length === 0) return;

    const included = new Set<string>();

    for (const key of selectedKeys) {
      for (const item of descendants(components, key)) {
        included.add(item);
      }
    }

    const stored = components
      .filter((component) => included.has(component.key))
      .map((component) => ({ ...component }));

    if (stored.length > 0) {
      clipboardRef.current = stored;
    }
  }

  function cutSelection() {
    if (selectedKeys.length === 0) return;

    copySelection();
    removeSelection();
  }

  function selectAllInFrame() {
    const components = currentPage().components;

    setSelectedKeys(
      components
        .filter(
          (component) =>
            component.parent === null && component.visible
        )
        .map((component) => component.key)
    );
    setEditingTextKey(null);
  }

  function pasteClipboard() {
    const clipboard = clipboardRef.current;

    if (clipboard.length === 0) return;

    const components = currentPage().components;

    const clones = pasteComponents(clipboard, components, {
      offset: 16,
      parentOverride: null
    });

    if (clones.length === 0) return;

    const cloneRoots = clones
      .filter((item) => item.parent === null)
      .map((item) => item.key);

    if (
      structuralChange([...components, ...clones])
    ) {
      setSelectedKeys(cloneRoots);
      setEditingTextKey(null);
    }
  }

  function groupSelection() {
    const components = currentPage().components;

    const pageLevel = selectedKeys.filter(
      (key) =>
        components.find((item) => item.key === key)
          ?.parent === null
    );

    if (
      pageLevel.length < 2 ||
      pageLevel.length !== selectedKeys.length
    ) {
      setError(
        "Select two or more page-level elements to group."
      );
      return;
    }

    const result = groupComponents(
      components,
      pageLevel,
      selectionBoxes
    );

    if (!result) {
      setError("Cannot group this selection.");
      return;
    }

    if (structuralChange(result.components)) {
      setSelectedKeys([result.groupKey]);
      setEditingTextKey(null);
    }
  }

  function ungroupSelected(key: string) {
    const components = currentPage().components;
    const container = components.find(
      (item) => item.key === key
    );

    if (
      !container ||
      container.type !== "container" ||
      !container.layout
    ) {
      setError(
        "Only a positioned container can be ungrouped."
      );
      return;
    }

    if (
      structuralChange(
        ungroupComponent(components, key)
      )
    ) {
      setSelectedKeys([]);
      setEditingTextKey(null);
    }
  }

  function renameLayer(key: string, id: string) {
    const parsed = ComponentIdSchema.safeParse(id);

    if (!parsed.success) {
      setError(formatValidationError(parsed.error));
      return;
    }

    const components = currentPage().components;

    if (
      components.some(
        (item) => item.key !== key && item.id === id
      )
    ) {
      setError("Component IDs must be unique on this page.");
      return;
    }

    structuralChange(
      components.map((component) =>
        component.key === key
          ? { ...component, id }
          : component
      )
    );
  }

  function toggleVisible(key: string) {
    structuralChange(
      currentPage().components.map((component) =>
        component.key === key
          ? { ...component, visible: !component.visible }
          : component
      )
    );
  }

  function toggleLocked(key: string) {
    structuralChange(
      currentPage().components.map((component) => {
        if (component.key !== key || !component.layout) {
          return component;
        }

        return {
          ...component,
          layout: {
            ...component.layout,
            locked: !component.layout.locked
          }
        } as ComponentDefinition;
      })
    );
  }

  function arrange(
    key: string,
    where: "front" | "back" | "forward" | "backward"
  ) {
    structuralChange(
      arrangeComponent(
        currentPage().components,
        key,
        where
      )
    );
  }

  function removeComponent(key: string) {
    if (selectedKeys.includes(key)) {
      removeSelection();
      return;
    }

    const components = currentPage().components;

    if (
      descendants(components, key).size > 1 &&
      !window.confirm(
        "Delete this component and its children?"
      )
    ) {
      return;
    }

    if (
      structuralChange(
        deleteComponent(components, key)
      )
    ) {
      setSelectedKeys([]);
    }
  }

  function setCanvasSize(width: number, height: number) {
    const current = definitionRef.current;
    const target = currentPage();

    const result = PageSchema.safeParse({
      ...target,
      canvas: { width, height }
    });

    if (!result.success) {
      setError(formatValidationError(result.error));
      return;
    }

    applyDefinition({
      ...current,
      pages: current.pages.map((item) =>
        item.key === target.key ? result.data : item
      )
    });
  }

  function fitToSelection() {
    const box = selectedComponent
      ? selectionBoxes[selectedComponent.key]
      : undefined;

    if (!box) return;

    const zoomNext = clamp(
      Math.round(
        Math.min(
          900 / Math.max(box.width, 1),
          600 / Math.max(box.height, 1),
          2
        ) * 100
      ) / 100,
      0.1,
      2
    );

    setZoom(zoomNext);
  }

  function changeZoom(factor: number) {
    setZoom((current) =>
      clamp(Math.round(current * factor * 100) / 100, 0.1, 4)
    );
  }

  // Global editor shortcuts.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return;

      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (modifier && key === "z") {
        event.preventDefault();

        if (event.shiftKey) redo();
        else undo();

        return;
      }

      if (modifier && key === "y") {
        event.preventDefault();
        redo();
        return;
      }

      if (modifier && key === "d") {
        event.preventDefault();
        duplicateSelection();
        return;
      }

      if (modifier && key === "c") {
        event.preventDefault();
        copySelection();
        return;
      }

      if (modifier && key === "v") {
        event.preventDefault();
        pasteClipboard();
        return;
      }

      if (modifier && key === "x") {
        event.preventDefault();
        cutSelection();
        return;
      }

      if (modifier && key === "a") {
        event.preventDefault();
        selectAllInFrame();
        return;
      }

      if (modifier && key === "s") {
        event.preventDefault();
        void save();
        return;
      }

      if (
        modifier &&
        (event.code === "BracketRight" ||
          event.code === "BracketLeft")
      ) {
        event.preventDefault();

        const first = selectedKeys[0];

        if (!first) return;

        arrange(
          first,
          event.code === "BracketRight"
            ? event.shiftKey
              ? "front"
              : "forward"
            : event.shiftKey
              ? "back"
              : "backward"
        );
        return;
      }

      if (modifier && key === "g") {
        event.preventDefault();

        if (event.shiftKey) {
          if (selectedKeys[0]) {
            ungroupSelected(selectedKeys[0]);
          }
        } else {
          groupSelection();
        }

        return;
      }

      if (modifier && (key === "=" || key === "+")) {
        event.preventDefault();
        changeZoom(1.1);
        return;
      }

      if (modifier && key === "-") {
        event.preventDefault();
        changeZoom(1 / 1.1);
        return;
      }

      if (event.shiftKey && event.code === "Digit1") {
        event.preventDefault();
        setFitToken((value) => value + 1);
        return;
      }

      if (event.shiftKey && event.code === "Digit2") {
        event.preventDefault();
        fitToSelection();
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        removeSelection();
        return;
      }

      if (event.key === "Escape") {
        if (editingTextKey) {
          setEditingTextKey(null);
        } else {
          setSelectedKeys([]);
        }

        return;
      }

      if (modifier || event.altKey) return;

      if (key === "v") {
        setTool("select");
        return;
      }

      if (key === "h") {
        setTool("hand");
        return;
      }

      if (key === "t") {
        addComponent("text");
        return;
      }

      if (event.shiftKey && key === "a") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    }
  });

  useEffect(() => {
    if (!contextMenu) return;

    function close() {
      setContextMenu(null);
    }

    window.addEventListener("pointerdown", close);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);

    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
    };
  }, [contextMenu]);

  async function save() {
    if (saving) return;

    const parsed = DefinitionSchema.safeParse(
      definitionRef.current
    );

    if (!parsed.success) {
      setError(formatValidationError(parsed.error));
      return;
    }

    const generation = editGeneration.current;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const result = await command<{ revision: number }>({
        op: "save",
        id: initial.id,
        revision,
        definition: parsed.data
      });

      setRevision(result.revision);

      if (editGeneration.current === generation) {
        definitionRef.current = parsed.data;
        setDefinition(parsed.data);
        setDirty(false);
        setNotice("Project saved.");
      } else {
        setNotice("Saved. Newer edits remain unsaved.");
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function preview() {
    if (
      dirty &&
      !window.confirm(
        "Preview shows the last saved project. Continue without saving?"
      )
    ) {
      return;
    }

    const params = new URLSearchParams({
      id: initial.id,
      route: page.route
    });

    window.open(
      `/preview?${params}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  const presetValue = `${canvas.width}x${canvas.height}`;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={(event) => {
        const data = event.active.data.current;

        if (data?.source === "palette") {
          setDragLabel(
            getPaletteItem(String(data.itemId ?? ""))?.label ??
              "Component"
          );
        } else {
          setDragLabel("Move component");
        }
      }}
      onDragMove={handleDragMove}
      onDragCancel={() => {
        setDragLabel("");
        setPaletteDropFormKey(null);
      }}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-screen min-h-[600px] flex-col overflow-hidden bg-slate-100">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-4 py-2">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/"
              className="flex items-center gap-2"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-base font-bold text-white">
                Z
              </div>

              <span className="text-lg font-bold tracking-tight text-slate-900">
                Zyntax
              </span>
            </a>

            <div className="h-6 w-px bg-slate-200" />

            <div className="min-w-0">
              <h1 className="max-w-48 truncate text-sm font-semibold">
                {initial.name}
              </h1>

              <p className="text-[11px] text-slate-500">
                {page.name} · {page.route}
              </p>
            </div>

            <div className="h-6 w-px bg-slate-200" />

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                title="Select tool (V)"
                aria-label="Select tool"
                aria-pressed={tool === "select"}
                className={[
                  "flex h-7 w-8 items-center justify-center rounded-md",
                  tool === "select"
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-500 hover:bg-white"
                ].join(" ")}
                onClick={() => setTool("select")}
              >
                <MousePointer2 size={15} />
              </button>

              <button
                type="button"
                title="Hand tool (H) — drag to pan"
                aria-label="Hand tool"
                aria-pressed={tool === "hand"}
                className={[
                  "flex h-7 w-8 items-center justify-center rounded-md",
                  tool === "hand"
                    ? "bg-white text-indigo-600 shadow-sm"
                    : "text-slate-500 hover:bg-white"
                ].join(" ")}
                onClick={() => setTool("hand")}
              >
                <Hand size={15} />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                disabled={
                  historyRef.current.past.length === 0
                }
                onClick={undo}
              >
                <Undo2 size={15} />
              </button>

              <button
                type="button"
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                disabled={
                  historyRef.current.future.length === 0
                }
                onClick={redo}
              >
                <Redo2 size={15} />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="status"
              className="flex items-center gap-2 text-xs"
            >
              <span
                className={[
                  "h-2 w-2 rounded-full",
                  saving
                    ? "animate-pulse bg-indigo-500"
                    : dirty
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                ].join(" ")}
              />

              <span
                className={
                  dirty
                    ? "font-medium text-amber-600"
                    : "text-slate-500"
                }
              >
                {saving
                  ? "Saving…"
                  : dirty
                    ? "Unsaved changes"
                    : "All changes saved"}
              </span>
            </div>

            <div className="h-5 w-px bg-slate-200" />

            <button
              type="button"
              className="btn-secondary"
              onClick={preview}
              disabled={saving}
            >
              Preview ↗
            </button>

            <ProjectActions
              projectId={initial.id}
              projectName={initial.name}
              revision={revision}
              dirty={dirty}
              saving={saving}
            />

            <button
              type="button"
              className="btn-primary"
              onClick={save}
              disabled={saving || !dirty}
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="whitespace-pre-wrap border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="border-b bg-emerald-50 px-4 py-1.5 text-sm text-emerald-700">
            {notice}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="grid h-full min-w-[960px] grid-cols-[250px_minmax(320px,1fr)_330px]">
            <aside className="overflow-y-auto border-r bg-white p-3">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="section-title">Pages</h2>

                <button
                  type="button"
                  className="btn-small"
                  onClick={createPage}
                >
                  + Page
                </button>
              </div>

              <div className="space-y-1">
                {definition.pages.map((item) => (
                  <button
                    type="button"
                    key={item.key}
                    data-testid={`page-${item.route}`}
                    onClick={() => switchPage(item.key)}
                    className={[
                      "block w-full rounded-lg p-2 text-left",
                      item.key === page.key
                        ? "bg-indigo-50 text-indigo-700"
                        : "hover:bg-slate-50"
                    ].join(" ")}
                  >
                    <span className="flex items-center justify-between gap-2 text-sm font-medium">
                      <span>{item.name}</span>

                      {definition.startPageKey === item.key && (
                        <span
                          title="Startup page"
                          className="text-amber-500"
                        >
                          ★
                        </span>
                      )}
                    </span>

                    <span className="block truncate font-mono text-xs text-slate-400">
                      {item.route}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  className="btn-small"
                  onClick={renamePage}
                >
                  Rename
                </button>

                <button
                  type="button"
                  className="btn-danger"
                  onClick={removePage}
                  disabled={page.route === "/"}
                >
                  Delete
                </button>
              </div>

              <button
                type="button"
                onClick={setStartupPage}
                className={[
                  "mt-2 flex w-full items-center justify-center gap-2",
                  "rounded-lg border px-3 py-1.5 text-xs font-medium",
                  definition.startPageKey === page.key
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                ].join(" ")}
              >
                <span className="text-base">
                  {definition.startPageKey === page.key
                    ? "★"
                    : "☆"}
                </span>

                {definition.startPageKey === page.key
                  ? "Startup page"
                  : "Set as startup page"}
              </button>

              <hr className="my-4" />

              <h2 className="section-title mb-2">
                Components
              </h2>

              <div className="space-y-3">
                <input
                  ref={searchRef}
                  className="field py-1.5 text-xs"
                  placeholder="Search components... (Shift+A)"
                  value={componentSearch}
                  onChange={(event) =>
                    setComponentSearch(event.target.value)
                  }
                />

                {paletteGroups.map((group) => {
                  const filtered = group.items.filter(
                    (item) =>
                      item.label
                        .toLowerCase()
                        .includes(
                          componentSearch.toLowerCase()
                        ) ||
                      (item.keywords ?? "")
                        .toLowerCase()
                        .includes(
                          componentSearch.toLowerCase()
                        )
                  );

                  if (!filtered.length) return null;

                  return (
                    <details
                      key={group.title}
                      open
                      className="group"
                    >
                      <summary className="mb-1.5 cursor-pointer select-none text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {group.title}
                      </summary>

                      <div className="space-y-1.5">
                        {filtered.map((item) => (
                          <PaletteItem
                            key={item.id}
                            itemId={item.id}
                            add={() => addComponent(item.id)}
                          />
                        ))}
                      </div>
                    </details>
                  );
                })}

                {!paletteGroups.some((group) =>
                  group.items.some((item) =>
                    item.label
                      .toLowerCase()
                      .includes(
                        componentSearch.toLowerCase()
                      )
                  )
                ) && (
                  <p className="text-xs text-slate-400">
                    No matching components.
                  </p>
                )}
              </div>

              <h2 className="section-title mb-2">Data</h2>

              <DataPanel
                apis={apis}
                variables={variables}
                auth={definition.auth ?? defaultAuthSettings}
                pages={definition.pages}
                onChangeApis={changeApis}
                onChangeVariables={changeVariables}
                onChangeAuth={changeAuth}
              />

              <hr className="my-4" />

              <h2 className="section-title mb-2">Templates</h2>

              <TemplateGallery
                onInsert={(template) =>
                  useTemplate(template, "insert")
                }
                onCreatePage={(template) =>
                  useTemplate(template, "page")
                }
              />

              <PageInspector
                key={page.key}
                page={page}
                pages={definition.pages}
                onChange={updatePage}
              />

              <hr className="my-4" />

              <h2 className="section-title mb-2">Layers</h2>

              <LayersPanel
                components={page.components}
                selectedKeys={selectedKeys}
                onSelect={(keys) => {
                  setSelectedKeys(keys);
                  setEditingTextKey(null);
                }}
                onRename={renameLayer}
                onToggleVisible={toggleVisible}
                onToggleLocked={toggleLocked}
                onArrange={arrange}
                onDuplicate={(key) => {
                  setSelectedKeys([key]);
                  duplicateSelection();
                }}
                onDelete={removeComponent}
                onGroup={groupSelection}
                onUngroup={ungroupSelected}
              />

              <hr className="my-4" />

              <hr className="my-4" />

              <div className="mb-2 flex items-center justify-between">
                <h2 className="section-title">My Components</h2>

                <button
                  type="button"
                  className="btn-small"
                  onClick={saveSelectionAsComponent}
                >
                  + Save selection
                </button>
              </div>

              <div className="space-y-1">
                {library.map((design) => (
                  <div
                    key={design.key}
                    className="flex items-center gap-1.5 rounded-lg border bg-white px-2 py-1.5 text-xs"
                  >
                    <span className="flex-1 truncate font-medium">
                      {design.name}
                    </span>

                    <button
                      type="button"
                      className="text-indigo-600"
                      onClick={() =>
                        insertLibraryDesign(design)
                      }
                    >
                      Insert
                    </button>

                    <button
                      type="button"
                      className="text-slate-400 hover:text-red-600"
                      onClick={() =>
                        changeLibrary(
                          library.filter(
                            (item) => item.key !== design.key
                          )
                        )
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}

                {library.length === 0 && (
                  <p className="text-xs text-slate-400">
                    Select elements and save them as a
                    reusable component.
                  </p>
                )}
              </div>

              <p className="mt-3 text-[11px] leading-4 text-slate-400">
                Drag onto the canvas or click to add. Drop an
                input over a form to add it as a child.
              </p>
            </aside>

            <main className="relative flex min-h-0 min-w-0 flex-col">
              {page.components.length === 0 && (
                <div className="pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-xs text-slate-400 shadow-sm">
                  Add components from the left panel, or
                  press T for text.
                </div>
              )}

              <DesignCanvas
                page={page}
                selectedKeys={selectedKeys}
                tool={tool}
                zoom={zoom}
                editingTextKey={editingTextKey}
                fitToken={fitToken}
                frameRef={frameRef}
                onSelect={(keys) => {
                  setSelectedKeys(keys);

                  if (
                    editingTextKey &&
                    !keys.includes(editingTextKey)
                  ) {
                    setEditingTextKey(null);
                  }
                }}
                onChangeComponents={(components, record) =>
                  changeComponents(components, record !== false)
                }
                onEditingText={setEditingTextKey}
                onZoomChange={setZoom}
                onSelectionBoxes={(boxes) =>
                  setSelectionBoxes((current) =>
                    sameRectMap(current, boxes)
                      ? current
                      : boxes
                  )
                }
                onContextMenu={({ clientX, clientY, key }) =>
                  setContextMenu({
                    x: clientX,
                    y: clientY,
                    key
                  })
                }
                dropFormKey={paletteDropFormKey}
              />

              <footer className="flex items-center justify-between gap-3 border-t bg-white px-3 py-1.5 text-xs text-slate-500">
                <div className="flex items-center gap-3">
                  <span>
                    Canvas {canvas.width} × {canvas.height}
                  </span>

                  <select
                    aria-label="Canvas size"
                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs"
                    value={
                      canvasPresets.some(
                        (preset) =>
                          preset.width === canvas.width &&
                          preset.height === canvas.height
                      )
                        ? presetValue
                        : ""
                    }
                    onChange={(event) => {
                      const preset = canvasPresets.find(
                        (item) =>
                          `${item.width}x${item.height}` ===
                          event.target.value
                      );

                      if (preset) {
                        setCanvasSize(
                          preset.width,
                          preset.height
                        );
                      }
                    }}
                  >
                    {!canvasPresets.some(
                      (preset) =>
                        preset.width === canvas.width &&
                        preset.height === canvas.height
                    ) && (
                      <option value="">
                        Custom {canvas.width} × {canvas.height}
                      </option>
                    )}

                    {canvasPresets.map((preset) => (
                      <option
                        key={preset.label}
                        value={`${preset.width}x${preset.height}`}
                      >
                        {preset.label} {preset.width} ×{" "}
                        {preset.height}
                      </option>
                    ))}
                  </select>

                  <CanvasLayoutControls
                    settings={{
                      ...DEFAULT_PAGE_LAYOUT,
                      waterFlow: page.layoutSettings?.waterFlow ?? page.waterFlow ?? false,
                      scrolling: page.layoutSettings?.scrolling ?? page.scrolling ?? false,
                      sheetHeight: page.layoutSettings?.sheetHeight ?? page.sheetHeight ?? canvas.height,
                      showViewportGuides: page.layoutSettings?.showViewportGuides ?? true
                    }}
                    deviceWidth={canvas.width}
                    deviceHeight={canvas.height}
                    onChange={(next) => {
                      const wasScrolling = page.layoutSettings?.scrolling ?? page.scrolling ?? false;
                      if (next.scrolling && !wasScrolling) {
                        setScrollHeightDraft(next.sheetHeight);
                        setScrollAutoGrowDraft(page.autoGrow ?? true);
                        setScrollSmoothDraft(page.smoothScrolling ?? true);
                        setScrollSetupOpen(true);
                        return;
                      }
                      updatePage({ ...page, ...next, waterFlow: next.waterFlow, scrolling: next.scrolling, sheetHeight: next.sheetHeight, layoutSettings: next });
                    }}
                  />
                  {selectedKeys.length > 0 && (
                    <span>
                      {selectedKeys.length} selected
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    title="Zoom out (Ctrl+-)"
                    className="flex h-6 w-6 items-center justify-center rounded hover:bg-slate-100"
                    onClick={() => changeZoom(1 / 1.1)}
                  >
                    <ZoomOut size={14} />
                  </button>

                  <button
                    type="button"
                    title="Reset zoom to 100%"
                    className="w-12 rounded px-1 py-0.5 text-center hover:bg-slate-100"
                    onClick={() => setZoom(1)}
                  >
                    {Math.round(zoom * 100)}%
                  </button>

                  <button
                    type="button"
                    aria-label="Zoom in"
                    title="Zoom in (Ctrl+=)"
                    className="flex h-6 w-6 items-center justify-center rounded hover:bg-slate-100"
                    onClick={() => changeZoom(1.1)}
                  >
                    <ZoomIn size={14} />
                  </button>

                  <button
                    type="button"
                    title="Fit canvas (Shift+1)"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-100"
                    onClick={() =>
                      setFitToken((value) => value + 1)
                    }
                  >
                    <Maximize size={13} />
                    Fit
                  </button>
                </div>
              </footer>
            </main>

            <aside className="overflow-y-auto border-l bg-white">
              {selectedComponents.length > 1 ? (
                <div className="space-y-4 p-5">
                  <div>
                    <h2 className="font-semibold">
                      {selectedComponents.length} elements
                      selected
                    </h2>

                    <p className="text-xs text-slate-500">
                      Drag to move them together. Use the
                      layers panel for order, or group
                      them.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-small"
                      onClick={groupSelection}
                    >
                      Group
                    </button>

                    <button
                      type="button"
                      className="btn-small"
                      onClick={duplicateSelection}
                    >
                      Duplicate
                    </button>

                    <button
                      type="button"
                      className="btn-danger"
                      onClick={removeSelection}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <Inspector
                  key={selectedComponent?.key ?? "empty"}
                  component={selectedComponent}
                  components={page.components}
                  pages={definition.pages}
                  currentPage={page}
                  apis={apis}
                  variables={variables}
                  onChange={(component) => {
                    changeComponents(
                      currentPage().components.map((item) =>
                        item.key === component.key
                          ? component
                          : item
                      ),
                      true,
                      `inspector:${component.key}`
                    );
                  }}
                  onDelete={removeSelection}
                  onMove={(offset) => {
                    if (selectedComponent) {
                      structuralChange(
                        reorderComponent(
                          currentPage().components,
                          selectedComponent.key,
                          offset
                        )
                      );
                    }
                  }}
                  onParent={(parent) => {
                    if (selectedComponent) {
                      changeParent(
                        selectedComponent.key,
                        parent
                      );
                    }
                  }}
                />
              )}
            </aside>
          </div>
        </div>
      </div>

      <DragOverlay>
        {dragLabel && (
          <div className="rounded-lg border border-indigo-300 bg-white px-5 py-3 text-sm font-medium shadow-lg">
            {dragLabel}
          </div>
        )}
      </DragOverlay>

      {scrollSetupOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setScrollSetupOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="scroll-setup-title" className="w-full max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-2xl">
            <div><h2 id="scroll-setup-title" className="text-lg font-semibold text-slate-900">Enable page scrolling</h2><p className="mt-1 text-sm text-slate-500">Set a starting sheet height. You can change it later.</p></div>
            <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Current canvas: {canvas.width} × {canvas.height}px</div>
            <label className="property">Sheet height (px)<input className="field" type="number" min={canvas.height} max={100000} step={100} value={scrollHeightDraft} onChange={(event) => setScrollHeightDraft(Math.max(canvas.height, Math.min(100000, Number(event.target.value) || canvas.height)))} /></label>
            <div className="flex flex-wrap gap-2">{[2, 3, 5].map((screens) => <button key={screens} type="button" className="rounded-lg border px-3 py-2 text-sm hover:border-indigo-400" onClick={() => setScrollHeightDraft(Math.min(100000, canvas.height * screens))}>{screens} screens</button>)}<button type="button" className="rounded-lg border px-3 py-2 text-sm hover:border-indigo-400" onClick={() => setScrollHeightDraft(canvas.height)}>Custom</button></div>
            <label className="check"><input type="checkbox" checked={scrollAutoGrowDraft} onChange={(event) => setScrollAutoGrowDraft(event.target.checked)} /> Automatically grow with content</label>
            <label className="check"><input type="checkbox" checked={scrollSmoothDraft} onChange={(event) => setScrollSmoothDraft(event.target.checked)} /> Smooth scrolling</label>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setScrollSetupOpen(false)}>Cancel</button><button type="button" className="btn-primary" onClick={() => { const layoutSettings = { ...DEFAULT_PAGE_LAYOUT, ...(page.layoutSettings ?? {}), waterFlow: page.layoutSettings?.waterFlow ?? page.waterFlow ?? false, scrolling: true, sheetHeight: scrollHeightDraft, showViewportGuides: page.layoutSettings?.showViewportGuides ?? true }; updatePage({ ...page, ...layoutSettings, scrolling: true, sheetHeight: scrollHeightDraft, autoGrow: scrollAutoGrowDraft, smoothScrolling: scrollSmoothDraft, layoutSettings }); setScrollSetupOpen(false); }}>Apply</button></div>
          </section>
        </div>
      )}
      {contextMenu && (
        <div
          className="fixed min-w-44 rounded-lg border border-slate-200 bg-white py-1 text-xs text-slate-700 shadow-xl"
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
            zIndex: 100
          }}
          onPointerDown={(event) =>
            event.stopPropagation()
          }
          onContextMenu={(event) =>
            event.preventDefault()
          }
        >
          {(() => {
            const key = contextMenu.key;
            const component = key
              ? currentPage().components.find(
                  (item) => item.key === key
                )
              : undefined;

            const item = (
              label: string,
              action: () => void,
              disabled = false
            ) => (
              <button
                key={label}
                type="button"
                disabled={disabled}
                className="block w-full px-3 py-1.5 text-left hover:bg-indigo-50 disabled:opacity-40"
                onClick={() => {
                  setContextMenu(null);
                  action();
                }}
              >
                {label}
              </button>
            );

            if (!key) {
              return item("Paste", pasteClipboard);
            }

            return (
              <>
                {item("Duplicate", duplicateSelection)}
                {item("Copy", copySelection)}
                {item("Cut", cutSelection)}
                {item("Paste", pasteClipboard)}
                {item(
                  "Create component",
                  saveSelectionAsComponent
                )}
                <hr className="my-1" />
                {item("Group", groupSelection)}
                {component?.type === "container" &&
                  item("Ungroup", () =>
                    ungroupSelected(key)
                  )}
                <hr className="my-1" />
                {item("Bring to front", () =>
                  arrange(key, "front")
                )}
                {item("Bring forward", () =>
                  arrange(key, "forward")
                )}
                {item("Send backward", () =>
                  arrange(key, "backward")
                )}
                {item("Send to back", () =>
                  arrange(key, "back")
                )}
                <hr className="my-1" />
                {component?.layout &&
                  item(
                    component.layout.locked
                      ? "Unlock"
                      : "Lock",
                    () => toggleLocked(key)
                  )}
                {component &&
                  item(
                    component.visible ? "Hide" : "Show",
                    () => toggleVisible(key)
                  )}
                {item("Delete", removeSelection)}
              </>
            );
          })()}
        </div>
      )}
    </DndContext>
  );
}
