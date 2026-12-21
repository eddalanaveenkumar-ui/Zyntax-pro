import { pointerWithin, rectIntersection, type CollisionDetection } from "@dnd-kit/core";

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
