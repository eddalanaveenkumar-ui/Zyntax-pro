import { pointerWithin, rectIntersection, type CollisionDetection } from "@dnd-kit/core";

/** The innermost container under the pointer, skipping any the ignore check rejects. */
export function containerKeyAtPoint(clientX: number, clientY: number, ignore?: (element: Element) => boolean): string | null {
  if (typeof document === "undefined") return null;
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    if (ignore?.(element)) continue;
    const key = element.closest("[data-drop-container='true']")?.getAttribute("data-container-key");
    if (key) return key;
  }
  return null;
}

export const containerCollisionDetection: CollisionDetection = (args) => {
  const collisions = args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);
  const targets = collisions.filter((collision) => {
    const data = args.droppableContainers.find((container) => container.id === collision.id)?.data.current;
    return data?.kind === "container" || data?.kind === "canvas";
  });
  if (!targets.length) return collisions;
  return targets.sort((a, b) => {
    const first = args.droppableContainers.find((container) => container.id === a.id)?.data.current;
    const second = args.droppableContainers.find((container) => container.id === b.id)?.data.current;
    return Number(second?.depth ?? -1) - Number(first?.depth ?? -1);
  });
};
