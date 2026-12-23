import type { Rect } from "../alignment";
import { acceptsChildren } from "./responsive-layout";

export interface TreeComponent {
  key: string;
  type: string;
  parent: string | null;
}

export function isDescendant<T extends TreeComponent>(components: T[], componentKey: string, possibleParentKey: string): boolean {
  const byKey = new Map(components.map((component) => [component.key, component]));
  const visited = new Set<string>();
  let current = byKey.get(possibleParentKey);
  while (current) {
    if (current.key === componentKey || visited.has(current.key)) return true;
    visited.add(current.key);
    if (!current.parent) break;
    current = byKey.get(current.parent);
  }
  return false;
}

export function hasFormAncestor<T extends TreeComponent>(components: T[], parentKey: string): boolean {
  const byKey = new Map(components.map((component) => [component.key, component]));
  const visited = new Set<string>();
  let current = byKey.get(parentKey);
  while (current) {
    if (current.type === "form") return true;
    if (visited.has(current.key)) return true;
    visited.add(current.key);
    if (!current.parent) break;
    current = byKey.get(current.parent);
  }
  return false;
}

export function canInsertInto<T extends TreeComponent>(components: T[], child: T, parentKey: string | null): boolean {
  if (!parentKey) return true;
  if (child.key === parentKey) return false;
  const parent = components.find((component) => component.key === parentKey);
  if (!parent || !acceptsChildren(parent.type)) return false;
  if (isDescendant(components, child.key, parentKey)) return false;
  const subtreeHasForm = child.type === "form" || components.some((component) => component.type === "form" && isDescendant(components, child.key, component.key));
  if (subtreeHasForm && hasFormAncestor(components, parentKey)) return false;
  return true;
}

/** Moves a child into a parent, before the given sibling or after all of them. */
export function insertIntoContainer<T extends TreeComponent>(components: T[], child: T, parentKey: string | null, beforeKey: string | null = null): T[] {
  if (!canInsertInto(components, child, parentKey)) return components;
  const rest = components.filter((component) => component.key !== child.key);
  const placed = { ...child, parent: parentKey };
  const index = beforeKey === null ? -1 : rest.findIndex((component) => component.key === beforeKey);
  return index < 0 ? [...rest, placed] : [...rest.slice(0, index), placed, ...rest.slice(index)];
}

/**
 * Finds which sibling a drop at the given point should go before. Returns null
 * to go last. Side-by-side siblings (rows, grids) split on x, stacked ones on y.
 */
export function siblingAfterPoint(siblings: { key: string; box: Rect }[], point: { x: number; y: number }, sideBySide: boolean): string | null {
  let nearest = -1;
  let shortest = Infinity;
  siblings.forEach(({ box }, index) => {
    const dx = Math.max(box.x - point.x, 0, point.x - box.x - box.width);
    const dy = Math.max(box.y - point.y, 0, point.y - box.y - box.height);
    const distance = dx * dx + dy * dy;
    if (distance < shortest) { shortest = distance; nearest = index; }
  });
  if (nearest < 0) return null;
  const { box } = siblings[nearest];
  const before = sideBySide ? point.x < box.x + box.width / 2 : point.y < box.y + box.height / 2;
  return siblings[before ? nearest : nearest + 1]?.key ?? null;
}
