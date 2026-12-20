export type AlignmentGuide =
  | "start"
  | "center"
  | "end"
  | null;

export interface AxisResult {
  percentage: number;
  pixels: number;
  guide: AlignmentGuide;
}

export function clamp(
  value: number,
  min: number,
  max: number
) {
  return Math.min(max, Math.max(min, value));
}

export function roundPosition(value: number) {
  return Math.round(value * 100) / 100;
}

export function calculateAxisPosition(
  desiredPixels: number,
  frameSize: number,
  elementSize: number,
  snapping: boolean,
  threshold = 6
): AxisResult {
  const available = Math.max(
    0,
    frameSize - elementSize
  );

  if (available === 0) {
    return {
      percentage: 0,
      pixels: 0,
      guide: null
    };
  }

  let pixels = clamp(desiredPixels, 0, available);
  let guide: AlignmentGuide = null;

  if (snapping) {
    const candidates = [
      { value: 0, guide: "start" as const },
      { value: available / 2, guide: "center" as const },
      { value: available, guide: "end" as const }
    ];

    const nearest = candidates.reduce(
      (best, current) =>
        Math.abs(current.value - pixels) <
        Math.abs(best.value - pixels)
          ? current
          : best
    );

    if (
      Math.abs(nearest.value - pixels) <= threshold
    ) {
      pixels = nearest.value;
      guide = nearest.guide;
    }
  }

  return {
    percentage: roundPosition(
      (pixels / available) * 100
    ),
    pixels: Math.round(pixels),
    guide
  };
}

export function guideLocation(
  guide: AlignmentGuide
): string {
  switch (guide) {
    case "start":
      return "0%";
    case "center":
      return "50%";
    case "end":
      return "100%";
    default:
      return "0%";
  }
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapResult {
  x: number;
  y: number;
  vertical: number[];
  horizontal: number[];
}

function axisCandidates(
  moving: { start: number; size: number },
  targets: { start: number; end: number }[],
  frameSize: number | null
): { value: number; delta: number }[] {
  const result: { value: number; delta: number }[] = [];
  const movingEdges = [
    moving.start,
    moving.start + moving.size / 2,
    moving.start + moving.size
  ];

  for (const target of targets) {
    for (const edge of [
      target.start,
      (target.start + target.end) / 2,
      target.end
    ]) {
      for (const movingEdge of movingEdges) {
        result.push({ value: edge, delta: edge - movingEdge });
      }
    }
  }

  if (frameSize !== null) {
    for (const edge of [0, frameSize / 2, frameSize]) {
      for (const movingEdge of movingEdges) {
        result.push({ value: edge, delta: edge - movingEdge });
      }
    }
  }

  return result;
}

function snapAxis(
  start: number,
  size: number,
  targets: { start: number; end: number }[],
  frameSize: number | null,
  tolerance: number
): { start: number; guides: number[] } {
  let bestDelta = 0;
  let bestDistance = tolerance + 1;

  for (const candidate of axisCandidates(
    { start, size },
    targets,
    frameSize
  )) {
    const distance = Math.abs(candidate.delta);

    if (
      distance <= tolerance &&
      distance < bestDistance
    ) {
      bestDistance = distance;
      bestDelta = candidate.delta;
    }
  }

  const snapped = start + bestDelta;

  if (bestDistance > tolerance) {
    return { start, guides: [] };
  }

  // Show a guide for each target edge that matches the snapped element.
  const edges = [
    snapped,
    snapped + size / 2,
    snapped + size
  ];

  const guideValues = new Set<number>();

  for (const target of targets) {
    for (const edge of [
      target.start,
      (target.start + target.end) / 2,
      target.end
    ]) {
      if (
        edges.some(
          (value) => Math.abs(value - edge) < 0.5
        )
      ) {
        guideValues.add(Math.round(edge));
      }
    }
  }

  if (frameSize !== null) {
    for (const edge of [0, frameSize / 2, frameSize]) {
      if (
        edges.some(
          (value) => Math.abs(value - edge) < 0.5
        )
      ) {
        guideValues.add(Math.round(edge));
      }
    }
  }

  return {
    start: snapped,
    guides: [...guideValues]
  };
}

/*
 * Snap a moving rectangle to sibling edges and centers, and
 * to the parent frame center and edges. Returns page coordinates
 * for the snapped bounds and the guide lines to draw.
 */
export function snapBounds(
  moving: Rect,
  targets: Rect[],
  frame: { width: number; height: number } | null,
  tolerance = 6,
  enabled = true
): SnapResult {
  if (!enabled) {
    return {
      x: moving.x,
      y: moving.y,
      vertical: [],
      horizontal: []
    };
  }

  const xTargets = targets.map((target) => ({
    start: target.x,
    end: target.x + target.width
  }));

  const yTargets = targets.map((target) => ({
    start: target.y,
    end: target.y + target.height
  }));

  const horizontal = snapAxis(
    moving.x,
    moving.width,
    xTargets,
    frame ? frame.width : null,
    tolerance
  );

  const vertical = snapAxis(
    moving.y,
    moving.height,
    yTargets,
    frame ? frame.height : null,
    tolerance
  );

  return {
    x: horizontal.start,
    y: vertical.start,
    vertical: horizontal.guides,
    horizontal: vertical.guides
  };
}
