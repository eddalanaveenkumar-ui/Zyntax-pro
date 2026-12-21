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

export function insertIntoContainer<T extends TreeComponent>(components: T[], child: T, parentKey: string | null): T[] {
  if (!canInsertInto(components, child, parentKey)) return components;
  return [...components.filter((component) => component.key !== child.key), { ...child, parent: parentKey }];
}
