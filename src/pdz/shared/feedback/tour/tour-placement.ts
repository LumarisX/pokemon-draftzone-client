export interface TourBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TourPlacement {
  left: number;
  top: number;
}

export const TOUR_GAP = 12;
export const TOUR_RING_GAP = 4;

const bottomOf = (box: TourBox) => box.top + box.height;
const rightOf = (box: TourBox) => box.left + box.width;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

export function intersect(a: TourBox, b: TourBox): TourBox | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const width = Math.min(rightOf(a), rightOf(b)) - left;
  const height = Math.min(bottomOf(a), bottomOf(b)) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : null;
}

export function centerCard(
  card: { width: number; height: number },
  bounds: TourBox,
): TourPlacement {
  return {
    left: bounds.left + (bounds.width - card.width) / 2,
    top: bounds.top + (bounds.height - card.height) / 2,
  };
}

export function placeBeside(
  target: TourBox,
  card: { width: number; height: number },
  bounds: TourBox,
): TourPlacement {
  const minLeft = bounds.left + TOUR_GAP;
  const maxLeft = rightOf(bounds) - card.width - TOUR_GAP;
  const minTop = bounds.top + TOUR_GAP;
  const maxTop = bottomOf(bounds) - card.height - TOUR_GAP;
  const besideTop = clamp(
    target.top + (target.height - card.height) / 2,
    minTop,
    maxTop,
  );
  const alignedLeft = clamp(
    target.left + (target.width - card.width) / 2,
    minLeft,
    maxLeft,
  );

  const right = rightOf(target) + TOUR_GAP;
  if (right <= maxLeft) return { left: right, top: besideTop };
  const left = target.left - card.width - TOUR_GAP;
  if (left >= minLeft) return { left, top: besideTop };
  const below = bottomOf(target) + TOUR_GAP;
  if (below <= maxTop) return { left: alignedLeft, top: below };
  const above = target.top - card.height - TOUR_GAP;
  if (above >= minTop) return { left: alignedLeft, top: above };
  return { left: maxLeft, top: maxTop };
}

export function dockCard(
  target: TourBox | null,
  card: { width: number; height: number },
  bounds: TourBox,
): TourPlacement {
  const left = bounds.left + (bounds.width - card.width) / 2;
  const bottom = bottomOf(bounds) - card.height - TOUR_GAP;
  const top = bounds.top + TOUR_GAP;
  const covered = !!target && bottomOf(target) + TOUR_GAP > bottom;
  const topIsFree = !!target && target.top >= top + card.height + TOUR_GAP;
  return { left, top: covered && topIsFree ? top : bottom };
}
