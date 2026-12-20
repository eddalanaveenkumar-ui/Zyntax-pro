import type { Rect } from "./alignment";

import type {
  ComponentDefinition,
  ComponentLayout
} from "./model";

export function descendants(
  components: ComponentDefinition[],
  key: string
): Set<string> {
  const result = new Set<string>([key]);

  let changed = true;

  while (changed) {
    changed = false;

    for (const component of components) {
      if (
        component.parent !== null &&
        result.has(component.parent) &&
        !result.has(component.key)
      ) {
        result.add(component.key);
        changed = true;
      }
    }
  }

  return result;
}

export function deleteComponent(
  components: ComponentDefinition[],
  key: string
) {
  const removed = descendants(components, key);

  return components.filter((item) => !removed.has(item.key));
}

export function reorderComponent(
  components: ComponentDefinition[],
  key: string,
  offset: -1 | 1
): ComponentDefinition[] {
  const current = components.find((item) => item.key === key);

  if (!current) return components;

  const siblings = components.filter(
    (item) => item.parent === current.parent
  );

  const index = siblings.findIndex((item) => item.key === key);
  const other = siblings[index + offset];

  if (!other) return components;

  const result = [...components];

  const a = result.findIndex((item) => item.key === key);
  const b = result.findIndex((item) => item.key === other.key);

  [result[a], result[b]] = [result[b], result[a]];

  return result;
}

export function moveComponent(
  components: ComponentDefinition[],
  key: string,
  parent: string | null
): ComponentDefinition[] {
  const current = components.find((item) => item.key === key);

  if (!current) return components;

  if (parent && descendants(components, key).has(parent)) {
    return components;
  }

  return [
    ...components.filter((item) => item.key !== key),
    { ...current, parent }
  ];
}

/*
 * Change paint order within the same parent. Later items in
 * the array render above earlier items.
 */
export function arrangeComponent(
  components: ComponentDefinition[],
  key: string,
  where: "front" | "back" | "forward" | "backward"
): ComponentDefinition[] {
  const current = components.find((item) => item.key === key);

  if (!current) return components;

  const remaining = components.filter(
    (item) => item.key !== key
  );

  const siblingIndexes = remaining
    .map((item, index) =>
      item.parent === current.parent ? index : -1
    )
    .filter((index) => index >= 0);

  if (where === "forward" || where === "backward") {
    const currentIndex = components.findIndex(
      (item) => item.key === key
    );

    const orderedSiblings = components
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.parent === current.parent);

    const position = orderedSiblings.findIndex(
      ({ item }) => item.key === key
    );

    const other =
      orderedSiblings[
        position + (where === "forward" ? 1 : -1)
      ];

    if (!other) return components;

    const result = [...components];

    const a = Math.max(currentIndex, 0);
    const b = other.index;

    [result[a], result[b]] = [result[b], result[a]];

    return result;
  }

  const result = [...remaining];

  if (where === "front") {
    const insertAt =
      siblingIndexes.length > 0
        ? siblingIndexes[siblingIndexes.length - 1] + 1
        : result.length;

    result.splice(insertAt, 0, current);
  } else {
    const insertAt =
      siblingIndexes.length > 0 ? siblingIndexes[0] : 0;

    result.splice(insertAt, 0, current);
  }

  return result;
}

function uniqueComponentId(
  base: string,
  used: Set<string>
): string {
  const stem =
    base.replace(/(?:-copy\d*)+$/, "").slice(0, 54) ||
    "component";

  let candidate = `${stem}-copy`;
  let index = 2;

  while (used.has(candidate)) {
    candidate = `${stem}-copy${index}`;
    index++;
  }

  used.add(candidate);

  return candidate;
}

/*
 * Duplicate a selection, including descendants. Selected roots
 * stay inside their original parent. Set parentOverride to move
 * the roots to another parent (for example null for the page).
 */
export function duplicateComponents(
  components: ComponentDefinition[],
  keys: string[],
  options: {
    offset?: number;
    parentOverride?: string | null;
  } = {}
): ComponentDefinition[] {
  const offset = options.offset ?? 16;

  const keySet = new Set(keys);

  const byKey = new Map(
    components.map((item) => [item.key, item])
  );

  function isSelectedRoot(component: ComponentDefinition) {
    let parentKey = component.parent;

    while (parentKey !== null) {
      if (keySet.has(parentKey)) return false;

      parentKey = byKey.get(parentKey)?.parent ?? null;
    }

    return true;
  }

  const roots = components.filter(
    (component) =>
      keySet.has(component.key) &&
      isSelectedRoot(component)
  );

  if (roots.length === 0) return [];

  const included = new Set<string>();

  for (const root of roots) {
    for (const key of descendants(components, root.key)) {
      included.add(key);
    }
  }

  const usedIds = new Set(components.map((item) => item.id));
  const keyMap = new Map<string, string>();

  for (const component of components) {
    if (included.has(component.key)) {
      keyMap.set(component.key, crypto.randomUUID());
    }
  }

  const clones: ComponentDefinition[] = [];

  for (const component of components) {
    if (!included.has(component.key)) continue;

    const isRoot = keySet.has(component.key) &&
      roots.some((root) => root.key === component.key);

    let parent = component.parent;

    if (isRoot && options.parentOverride !== undefined) {
      parent = options.parentOverride;
    } else if (parent !== null) {
      parent = keyMap.get(parent) ?? parent;
    }

    const next = {
      ...component,
      key: keyMap.get(component.key)!,
      id: uniqueComponentId(component.id, usedIds),
      parent,
      layout: component.layout
        ? {
            ...component.layout,
            x: component.layout.x + offset,
            y: component.layout.y + offset
          }
        : undefined
    } as ComponentDefinition;

    if (!next.layout) {
      delete (next as { layout?: ComponentLayout }).layout;
    }

    clones.push(next);
  }

  return clones;
}

/*
 * Paste previously copied components. Stored clipboard items
 * keep their original parent links inside the clipboard; root
 * items move to parentOverride (the page by default).
 */
export function pasteComponents(
  stored: ComponentDefinition[],
  existing: ComponentDefinition[],
  options: {
    offset?: number;
    parentOverride?: string | null;
  } = {}
): ComponentDefinition[] {
  if (stored.length === 0) return [];

  const offset = options.offset ?? 16;
  const storedKeys = new Set(
    stored.map((component) => component.key)
  );

  const rootKeys = new Set(
    stored
      .filter(
        (component) =>
          component.parent === null ||
          !storedKeys.has(component.parent)
      )
      .map((component) => component.key)
  );

  const usedIds = new Set(
    existing.map((component) => component.id)
  );

  const keyMap = new Map(
    stored.map((component) => [
      component.key,
      crypto.randomUUID()
    ])
  );

  return stored.map((component) => {
    const isRoot = rootKeys.has(component.key);

    let parent: string | null = component.parent;

    if (component.parent !== null && keyMap.has(component.parent)) {
      parent = keyMap.get(component.parent)!;
    } else if (isRoot && options.parentOverride !== undefined) {
      parent = options.parentOverride;
    }

    const next = {
      ...component,
      key: keyMap.get(component.key)!,
      id: uniqueComponentId(component.id, usedIds),
      parent,
      layout: component.layout
        ? {
            ...component.layout,
            x: component.layout.x + offset,
            y: component.layout.y + offset
          }
        : undefined
    } as ComponentDefinition;

    if (!next.layout) {
      delete (next as { layout?: unknown }).layout;
    }

    return next;
  });
}

export interface GroupResult {
  components: ComponentDefinition[];
  groupKey: string;
}

function uniqueContainerId(
  components: ComponentDefinition[]
): string {
  const ids = new Set(components.map((item) => item.id));

  let index = 1;

  while (ids.has(`group${index}`)) index++;

  return `group${index}`;
}

/*
 * Group page-level components into a new container frame.
 * bounds are measured in page canvas coordinates.
 */
export function groupComponents(
  components: ComponentDefinition[],
  keys: string[],
  bounds: Record<string, Rect>
): GroupResult | null {
  const byKey = new Map(
    components.map((item) => [item.key, item])
  );

  const selected = keys
    .map((key) => byKey.get(key))
    .filter(
      (item): item is ComponentDefinition =>
        Boolean(item) && item!.parent === null
    );

  if (selected.length < 2) return null;

  const measured = selected.filter(
    (item) => bounds[item.key]
  );

  if (measured.length !== selected.length) return null;

  const minX = Math.min(
    ...measured.map((item) => bounds[item.key].x)
  );

  const minY = Math.min(
    ...measured.map((item) => bounds[item.key].y)
  );

  const maxX = Math.max(
    ...measured.map(
      (item) => bounds[item.key].x + bounds[item.key].width
    )
  );

  const maxY = Math.max(
    ...measured.map(
      (item) => bounds[item.key].y + bounds[item.key].height
    )
  );

  const groupKey = crypto.randomUUID();

  const selectedKeys = new Set(
    measured.map((item) => item.key)
  );

  const group: ComponentDefinition = {
    key: groupKey,
    id: uniqueContainerId(components),
    parent: null,
    visible: true,
    margin: 0,
    padding: 0,
    type: "container",
    direction: "column",
    gap: 0,
    layout: {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY)
    }
  };

  const updated = components.map((component) => {
    if (!selectedKeys.has(component.key)) return component;

    const box = bounds[component.key];

    return {
      ...component,
      parent: groupKey,
      layout: {
        ...component.layout,
        x: box.x - minX,
        y: box.y - minY,
        width: box.width,
        height: box.height
      }
    } as ComponentDefinition;
  });

  return {
    components: [...updated, group],
    groupKey
  };
}

/*
 * Remove a group container and move its children to the
 * container's parent, preserving their absolute positions.
 */
export function ungroupComponent(
  components: ComponentDefinition[],
  key: string
): ComponentDefinition[] {
  const container = components.find(
    (item) => item.key === key
  );

  if (
    !container ||
    container.type !== "container" ||
    !container.layout
  ) {
    return components;
  }

  const offset = container.padding;

  return components
    .filter((item) => item.key !== key)
    .map((component) => {
      if (component.parent !== key) return component;

      if (!component.layout) {
        return { ...component, parent: container.parent };
      }

      return {
        ...component,
        parent: container.parent,
        layout: {
          ...component.layout,
          x: container.layout!.x + offset + component.layout.x,
          y: container.layout!.y + offset + component.layout.y
        }
      };
    }) as ComponentDefinition[];
}
