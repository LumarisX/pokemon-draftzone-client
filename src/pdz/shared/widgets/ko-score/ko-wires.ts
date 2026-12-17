import { KoEdge, KoSide, koSideOf } from './ko-graph.model';

export type Point = { x: number; y: number };

export type KoAnchor = {
  side: KoSide;
  left: number;
  right: number;
  cx: number;
  cy: number;
};

export type KoWireKind = 'cross' | 'team' | 'self';

export type KoWireTone = KoSide | 'team' | 'self';

export type KoWire = {
  to: string;
  from: string;
  kind: KoWireKind;
  tone: KoWireTone;
  indirect: boolean;
  note: string;
  d: string;
  label: Point;
  edge: 'center' | KoSide;
};

export type KoBoardMeasure = {
  anchors: Record<string, KoAnchor>;
  width: number;
};

export const KO_WIRE_TONES: readonly KoWireTone[] = [
  'side1',
  'side2',
  'team',
  'self',
];

const DIRECTION: Readonly<Record<KoSide, number>> = { side1: 1, side2: -1 };

const LABEL_STEPS = 40;

const LANE_OFFSET = 6;

const HEAD_SETBACK = 8;

export function innerPoint(
  anchor: KoAnchor,
  lane: 'out' | 'in' | 'mid' = 'mid',
): Point {
  const edge = anchor.side === 'side1' ? anchor.right : anchor.left;
  const shift = lane === 'out' ? -LANE_OFFSET : lane === 'in' ? LANE_OFFSET : 0;
  return { x: edge + 4 * DIRECTION[anchor.side], y: anchor.cy + shift };
}

function loopPoint(anchor: KoAnchor): Point {
  const edge = anchor.side === 'side1' ? anchor.right : anchor.left;
  return { x: edge + 6 * DIRECTION[anchor.side], y: anchor.cy };
}

function curve(p0: Point, p1: Point, p2: Point, p3: Point): string {
  return `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`;
}

export function straightWire(from: Point, to: Point): string {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const reach = length ? Math.max(0, 1 - HEAD_SETBACK / length) : 0;
  const x = from.x + (to.x - from.x) * reach;
  const y = from.y + (to.y - from.y) * reach;
  return `M ${from.x} ${from.y} L ${x} ${y}`;
}

function curveAt(t: number, p0: Point, p1: Point, p2: Point, p3: Point): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function labelPoint(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  distance: number,
): Point {
  let point = p3;
  for (let step = 1; step <= LABEL_STEPS; step++) {
    point = curveAt(1 - step / LABEL_STEPS, p0, p1, p2, p3);
    if (Math.hypot(point.x - p3.x, point.y - p3.y) >= distance) break;
  }
  return point;
}

export function koWires(
  edges: readonly KoEdge[],
  { anchors, width }: KoBoardMeasure,
): KoWire[] {
  const roomInside = (...cards: KoAnchor[]): number =>
    cards[0].side === 'side1'
      ? width / 2 - Math.max(...cards.map((card) => card.right))
      : Math.min(...cards.map((card) => card.left)) - width / 2;

  const inwardBow = (room: number, cap: number): number =>
    Math.max(12, Math.min(cap, (room - 10) / 0.75));

  return edges.flatMap((edge): KoWire[] => {
    const from = anchors[edge.from];
    const to = anchors[edge.to];
    if (!from || !to) return [];

    let kind: KoWireKind = 'cross';
    let reach = 96;
    let p0: Point;
    let p1: Point;
    let p2: Point;
    let p3: Point;

    if (edge.from === edge.to) {
      kind = 'self';
      const base = loopPoint(from);
      const bow = DIRECTION[from.side] * inwardBow(roomInside(from), 34);
      p0 = { x: base.x, y: base.y - LANE_OFFSET * 2 };
      p3 = { x: base.x, y: base.y + LANE_OFFSET * 2 };
      p1 = { x: base.x + bow, y: p0.y };
      p2 = { x: base.x + bow, y: p3.y };
    } else if (from.side === to.side) {
      kind = 'team';
      p0 = { ...loopPoint(from), y: from.cy - LANE_OFFSET };
      p3 = { ...loopPoint(to), y: to.cy + LANE_OFFSET };
      const bow =
        DIRECTION[from.side] *
        inwardBow(
          roomInside(from, to),
          Math.min(56, 20 + Math.abs(p3.y - p0.y) * 0.15),
        );
      p1 = { x: p0.x + bow, y: p0.y };
      p2 = { x: p3.x + bow, y: p3.y };
    } else {
      p0 = innerPoint(from, 'out');
      p3 = innerPoint(to, 'in');
      const dx = p3.x - p0.x;
      const turn = p0.x + dx * 0.3;
      p1 = { x: turn, y: p0.y };
      p2 = { x: turn, y: p3.y };
      reach = Math.max(44, Math.min(96, Math.abs(dx) * 0.35));
    }

    const lineEnd = {
      x: p3.x + HEAD_SETBACK * DIRECTION[to.side],
      y: p3.y,
    };

    return [
      {
        to: edge.to,
        from: edge.from,
        kind,
        tone: kind === 'cross' ? koSideOf(edge.from) : kind,
        indirect: edge.indirect,
        note: edge.note,
        d: curve(p0, p1, p2, lineEnd),
        label:
          kind === 'cross'
            ? labelPoint(p0, p1, p2, lineEnd, reach - HEAD_SETBACK)
            : curveAt(0.5, p0, p1, p2, lineEnd),
        edge: kind === 'cross' ? 'center' : from.side,
      },
    ];
  });
}

export function measureKoBoard(
  board: HTMLElement,
  cards: readonly HTMLElement[],
): KoBoardMeasure {
  const base = board.getBoundingClientRect();
  const anchors: Record<string, KoAnchor> = {};

  for (const card of cards) {
    const key = card.dataset['koKey'];
    if (!key) continue;
    const rect = card.getBoundingClientRect();
    const left = rect.left - base.left;
    anchors[key] = {
      side: koSideOf(key),
      left,
      right: left + rect.width,
      cx: left + rect.width / 2,
      cy: rect.top - base.top + rect.height / 2,
    };
  }

  return { anchors, width: base.width };
}
