import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { DraftOptions, Pokemon } from '@pdz/core/utils/pokemon';
import { KO_NOTE_MAX_LENGTH } from '@pdz/features/drafts/matchup-overview/matchup.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import {
  KO_SIDES,
  KO_STATE_LABELS,
  KoGraph,
  KoNodeState,
  KoSide,
  cycleKoState,
  emptyKoGraph,
  incomingKo,
  koIsPlaying,
  koKey,
  koSideOf,
  koState,
  linkKo,
  outgoingKos,
  setKoNote,
  setKoState,
  toggleKoIndirect,
  unlinkKo,
} from './ko-graph.model';

export type KoGraphPokemon = Pokemon<DraftOptions>;

export type KoGraphRosters = Record<KoSide, readonly KoGraphPokemon[]>;

export type KoGraphMode = 'drag' | 'attacker' | 'victim';

type Point = { x: number; y: number };

type Anchor = {
  side: KoSide;
  left: number;
  right: number;
  cx: number;
  cy: number;
};

type WireKind = 'cross' | 'team' | 'self';

type Wire = {
  to: string;
  from: string;
  kind: WireKind;
  tone: string;
  indirect: boolean;
  note: string;
  d: string;
  label: Point;
  edge: 'center' | KoSide;
};

type NodeView = {
  key: string;
  pokemon: KoGraphPokemon;
  state: KoNodeState;
  label: string;
  kos: number;
};

const DIRECTION: Readonly<Record<KoSide, number>> = { side1: 1, side2: -1 };
const UNHOVER_DELAY = 200;
const LONG_PRESS = 500;

type MenuTarget = { kind: 'card' | 'wire'; key: string };

const DRAG_THRESHOLD = 5;

const LABEL_STEPS = 40;

const LANE_OFFSET = 6;

let instances = 0;

function innerPoint(anchor: Anchor, lane: 'out' | 'in' | 'mid' = 'mid'): Point {
  const edge = anchor.side === 'side1' ? anchor.right : anchor.left;
  const shift = lane === 'out' ? -LANE_OFFSET : lane === 'in' ? LANE_OFFSET : 0;
  return { x: edge + 4 * DIRECTION[anchor.side], y: anchor.cy + shift };
}

function loopPoint(anchor: Anchor): Point {
  const edge = anchor.side === 'side1' ? anchor.right : anchor.left;
  return { x: edge + 6 * DIRECTION[anchor.side], y: anchor.cy };
}

function curve(p0: Point, p1: Point, p2: Point, p3: Point): string {
  return `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`;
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

@Component({
  selector: 'pdz-ko-graph',
  templateUrl: './ko-graph.component.html',
  styleUrl: './ko-graph.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    IconComponent,
    InputDirective,
    MenuComponent,
    MenuItemComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SpriteComponent,
    TooltipDirective,
  ],
})
export class KoGraphComponent {
  readonly mode = input<KoGraphMode>('drag');
  readonly sheets = input.required<KoGraphRosters>();
  readonly sideNames = input<Record<KoSide, string>>({
    side1: 'Team A',
    side2: 'Team B',
  });
  readonly graph = model<KoGraph>(emptyKoGraph());

  private readonly board = viewChild.required<ElementRef<HTMLElement>>('board');
  private readonly cards = viewChildren<ElementRef<HTMLElement>>('monCard');
  private readonly noteInput = viewChild<ElementRef<HTMLInputElement>>('note');
  private readonly menu = viewChild.required(MenuComponent);
  private readonly injector = inject(Injector);

  private readonly anchors = signal<Record<string, Anchor>>({});
  private readonly boardWidth = signal(0);
  private readonly drag = signal<{
    from: string;
    point: Point;
    target: string | null;
  } | null>(null);

  private pending: {
    key: string;
    pointerId: number;
    x: number;
    y: number;
  } | null = null;

  protected readonly sides = KO_SIDES;
  protected readonly tones = ['side1', 'side2', 'team', 'self'] as const;
  protected readonly stateLabels = KO_STATE_LABELS;
  protected readonly noteMaxLength = KO_NOTE_MAX_LENGTH;
  protected readonly markerSuffix = `ko-${++instances}`;

  protected readonly hovered = signal<string | null>(null);
  protected readonly editing = signal<string | null>(null);
  protected readonly selected = signal<string | null>(null);
  protected readonly menuTarget = signal<MenuTarget | null>(null);
  protected readonly stateActions: Readonly<Record<KoNodeState, string>> = {
    back: 'Move to Bench',
    played: 'Mark Survived',
    fainted: 'Mark Fainted',
  };
  protected readonly stateIcons: Readonly<Record<KoNodeState, string>> = {
    back: 'event_seat',
    played: 'favorite',
    fainted: 'heart_broken',
  };

  protected readonly menuView = computed(() => {
    const target = this.menuTarget();
    if (!target) return null;
    const graph = this.graph();
    const incoming = incomingKo(graph, target.key) ?? null;
    return {
      kind: target.kind,
      key: target.key,
      state: koState(graph, target.key),
      incoming,
      self: incoming?.from === target.key,
    };
  });

  private press: {
    timer: ReturnType<typeof setTimeout>;
    pointerId: number;
    x: number;
    y: number;
  } | null = null;
  private suppressClick = false;

  protected readonly states: readonly KoNodeState[] = ['back', 'played', 'fainted'];

  protected readonly selectedNode = computed(() => {
    const key = this.selected();
    if (!key) return null;
    const side = koSideOf(key);
    const node = this.nodes()[side].find((entry) => entry.key === key);
    if (!node) return null;
    const incoming = incomingKo(this.graph(), key) ?? null;
    const other: KoSide = side === 'side1' ? 'side2' : 'side1';
    const attackers = [...this.lineup()[other], ...this.lineup()[side]].filter(
      (entry) => entry.key !== key,
    );
    return {
      node,
      side,
      incoming,
      attackers,
      victims: outgoingKos(this.graph(), key).map((edge) => edge.to),
    };
  });

  protected readonly keys = computed<Record<KoSide, string[]>>(() => {
    const rosters = this.sheets();
    return {
      side1: rosters.side1.map((pokemon) => koKey('side1', pokemon.id)),
      side2: rosters.side2.map((pokemon) => koKey('side2', pokemon.id)),
    };
  });

  protected readonly nodes = computed<Record<KoSide, NodeView[]>>(() => {
    const graph = this.graph();
    const rosters = this.sheets();
    const build = (side: KoSide): NodeView[] =>
      rosters[side].map((pokemon) => {
        const key = koKey(side, pokemon.id);
        return {
          key,
          pokemon,
          state: koState(graph, key),
          label: pokemon.nickname || pokemon.name,
          kos: outgoingKos(graph, key).length,
        };
      });
    return { side1: build('side1'), side2: build('side2') };
  });

  protected readonly wires = computed<Wire[]>(() => {
    const anchors = this.anchors();
    const width = this.boardWidth();

    const roomInside = (...cards: Anchor[]): number =>
      cards[0].side === 'side1'
        ? width / 2 - Math.max(...cards.map((card) => card.right))
        : Math.min(...cards.map((card) => card.left)) - width / 2;

    const inwardBow = (room: number, cap: number): number =>
      Math.max(12, Math.min(cap, (room - 10) / 0.75));

    return this.graph()
      .edges.map((edge) => {
        const from = anchors[edge.from];
        const to = anchors[edge.to];
        if (!from || !to) return null;

        let kind: WireKind = 'cross';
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

        return {
          to: edge.to,
          from: edge.from,
          kind,
          tone:
            kind === 'self'
              ? 'self'
              : kind === 'team'
                ? 'team'
                : koSideOf(edge.from),
          indirect: edge.indirect,
          note: edge.note,
          d: curve(p0, p1, p2, p3),
          label:
            kind === 'cross'
              ? labelPoint(p0, p1, p2, p3, reach)
              : curveAt(0.5, p0, p1, p2, p3),
          edge: kind === 'cross' ? 'center' : from.side,
        } satisfies Wire;
      })
      .filter((wire): wire is Wire => wire !== null);
  });

  protected readonly lineup = computed<Record<KoSide, NodeView[]>>(() => {
    const nodes = this.nodes();
    return {
      side1: nodes.side1.filter((node) => koIsPlaying(node.state)),
      side2: nodes.side2.filter((node) => koIsPlaying(node.state)),
    };
  });

  protected readonly tray = computed<Record<KoSide, NodeView[]>>(() => {
    const nodes = this.nodes();
    return {
      side1: nodes.side1.filter((node) => !koIsPlaying(node.state)),
      side2: nodes.side2.filter((node) => !koIsPlaying(node.state)),
    };
  });

  protected readonly dragLine = computed<string | null>(() => {
    const drag = this.drag();
    if (!drag) return null;
    const anchor = this.anchors()[drag.from];
    if (!anchor) return null;
    const start = innerPoint(anchor, 'out');
    return `M ${start.x} ${start.y} L ${drag.point.x} ${drag.point.y}`;
  });

  protected readonly dragSource = computed(() => this.drag()?.from ?? null);
  protected readonly dragTarget = computed(() => this.drag()?.target ?? null);


  constructor() {
    const destroyRef = inject(DestroyRef);
    const observer = new ResizeObserver(() => this.measure());

    effect(() => {
      this.cards();
      this.sheets();
      observer.disconnect();
      observer.observe(this.board().nativeElement);
      this.measure();
    });

    effect(() => {
      this.mode();
      this.selected.set(null);
    });

    effect(() => {
      const input = this.noteInput();
      if (!input) return;
      input.nativeElement.focus();
      input.nativeElement.select();
    });

    destroyRef.onDestroy(() => {
      observer.disconnect();
      clearTimeout(this.unhoverTimer);
      this.cancelPress();
    });
  }

  protected onContextMenu(event: MouseEvent, target: MenuTarget): void {
    event.preventDefault();
    event.stopPropagation();
    const element = event.currentTarget as Element;
    let { clientX: x, clientY: y } = event;
    if (!x && !y) {
      const rect = element.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
    this.openMenu(target, x, y, element);
  }

  protected startPress(event: PointerEvent, target: MenuTarget): void {
    this.suppressClick = false;
    if (event.pointerType === 'mouse') return;
    this.cancelPress();
    const element = event.currentTarget as Element;
    const { clientX: x, clientY: y, pointerId } = event;
    this.press = {
      pointerId,
      x,
      y,
      timer: setTimeout(() => {
        this.press = null;
        this.suppressClick = true;
        this.onPointerCancel();
        this.openMenu(target, x, y, element);
      }, LONG_PRESS),
    };
  }

  private takeSuppressedClick(): boolean {
    const suppressed = this.suppressClick;
    this.suppressClick = false;
    return suppressed;
  }

  private cancelPress(): void {
    if (!this.press) return;
    clearTimeout(this.press.timer);
    this.press = null;
  }

  private openMenu(target: MenuTarget, x: number, y: number, element: Element): void {
    this.cancelPress();
    this.commitOpenNote();
    this.editing.set(null);
    clearTimeout(this.unhoverTimer);
    this.hovered.set(target.kind === 'wire' ? target.key : null);
    this.menuTarget.set(target);
    const focus = element instanceof HTMLElement ? element : undefined;
    afterNextRender(() => this.menu().openAt(x, y, focus), {
      injector: this.injector,
    });
  }

  protected menuSetState(key: string, state: KoNodeState): void {
    this.graph.update((graph) => setKoState(graph, key, state));
    if (this.selected() === key && !koIsPlaying(state)) this.selected.set(null);
  }

  protected menuSelfKo(key: string): void {
    this.graph.update((graph) => linkKo(graph, key, key));
  }

  protected menuToggleIndirect(key: string): void {
    this.graph.update((graph) => toggleKoIndirect(graph, key));
  }

  protected menuEditNote(key: string): void {
    this.hovered.set(key);
    this.editing.set(key);
  }

  protected menuRemove(key: string): void {
    this.hovered.set(null);
    this.onWireRemove(key);
  }

  private unhoverTimer: ReturnType<typeof setTimeout> | undefined;

  protected hover(key: string): void {
    clearTimeout(this.unhoverTimer);
    this.hovered.set(key);
  }

  protected unhover(): void {
    clearTimeout(this.unhoverTimer);
    this.unhoverTimer = setTimeout(() => this.hovered.set(null), UNHOVER_DELAY);
  }

  protected onCardClick(key: string): void {
    if (this.takeSuppressedClick()) return;
    const mode = this.mode();
    if (mode === 'drag') return;
    const selected = this.selected();

    if (selected === key) {
      this.selected.set(null);
      return;
    }

    if (mode === 'attacker' && selected) {
      this.link(selected, key);
      this.selected.set(null);
      return;
    }

    if (!koIsPlaying(koState(this.graph(), key))) {
      this.graph.update((graph) =>
        setKoState(graph, key, mode === 'victim' ? 'fainted' : 'played'),
      );
    }
    this.editing.set(null);
    this.selected.set(key);
  }

  protected setSelectedState(state: KoNodeState | undefined): void {
    const key = this.selected();
    if (!key || !state) return;
    this.graph.update((graph) => setKoState(graph, key, state));
    if (!koIsPlaying(state)) this.selected.set(null);
  }

  protected pickAttacker(attacker: string | null): void {
    const key = this.selected();
    if (!key) return;
    if (attacker === null) {
      this.graph.update((graph) => unlinkKo(graph, key));
      return;
    }
    this.graph.update((graph) => linkKo(graph, attacker, key));
  }

  protected selfKo(): void {
    const key = this.selected();
    if (!key) return;
    this.link(key, key);
    this.selected.set(null);
  }

  protected setSelectedIndirect(value: string | undefined): void {
    const key = this.selected();
    const incoming = key ? incomingKo(this.graph(), key) : null;
    if (!key || !incoming || !value) return;
    if (incoming.indirect !== (value === 'indirect'))
      this.graph.update((graph) => toggleKoIndirect(graph, key));
  }

  protected setSelectedNote(value: string): void {
    const key = this.selected();
    if (key) this.graph.update((graph) => setKoNote(graph, key, value));
  }

  protected closePanel(): void {
    this.selected.set(null);
  }

  private link(from: string, to: string): void {
    const graph = this.commitOpenNote();
    const linked = linkKo(graph, from, to);
    if (linked === graph) return;
    this.graph.set(linked);
    this.editing.set(to);
  }

  protected onPointerDown(event: PointerEvent, key: string): void {
    if (event.button !== 0) return;
    this.startPress(event, { kind: 'card', key });
    if (this.mode() !== 'drag') return;
    event.preventDefault();
    this.pending = {
      key,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    this.board().nativeElement.setPointerCapture(event.pointerId);
  }

  protected onPointerMove(event: PointerEvent): void {
    const press = this.press;
    if (
      press &&
      press.pointerId === event.pointerId &&
      Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_THRESHOLD
    ) {
      this.cancelPress();
    }

    const pending = this.pending;
    if (!pending || pending.pointerId !== event.pointerId) return;

    if (!this.drag()) {
      const moved = Math.hypot(
        event.clientX - pending.x,
        event.clientY - pending.y,
      );
      if (moved < DRAG_THRESHOLD) return;
      this.measure();
      this.hovered.set(null);
    }

    this.drag.set({
      from: pending.key,
      point: this.toBoard(event.clientX, event.clientY),
      target: this.keyAt(event.clientX, event.clientY),
    });
  }

  protected onPointerUp(event: PointerEvent): void {
    this.cancelPress();
    const pending = this.pending;
    if (!pending || pending.pointerId !== event.pointerId) return;
    this.pending = null;

    const board = this.board().nativeElement;
    if (board.hasPointerCapture(event.pointerId)) {
      board.releasePointerCapture(event.pointerId);
    }

    const drag = this.drag();
    this.drag.set(null);
    if (!drag) {
      this.cycle(pending.key);
      return;
    }

    const target = drag.target;
    if (!target) return;
    const graph = this.commitOpenNote();
    const linked = linkKo(graph, drag.from, target);
    if (linked === graph) return;
    this.graph.set(linked);
    this.editing.set(target);
  }

  protected onPointerCancel(): void {
    this.cancelPress();
    const pending = this.pending;
    this.pending = null;
    this.drag.set(null);
    const board = this.board().nativeElement;
    if (pending && board.hasPointerCapture(pending.pointerId)) {
      board.releasePointerCapture(pending.pointerId);
    }
  }

  protected onCardKey(event: KeyboardEvent, key: string): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (this.mode() === 'drag') this.cycle(key);
    else this.onCardClick(key);
  }

  protected markerFor(wire: Wire): string {
    return `url(#${this.markerSuffix}-${wire.tone})`;
  }

  protected onWireClick(to: string): void {
    if (this.takeSuppressedClick()) return;
    this.editing.set(null);
    this.graph.update((graph) => toggleKoIndirect(graph, to));
  }

  protected onWireRemove(to: string): void {
    this.editing.set(null);
    this.graph.update((graph) => unlinkKo(graph, to));
  }

  protected onNoteCommit(to: string, value: string): void {
    if (this.editing() === to) this.editing.set(null);
    this.graph.update((graph) => setKoNote(graph, to, value));
  }

  protected onNoteKey(event: KeyboardEvent, to: string, note: string): void {
    const input = event.target as HTMLInputElement;
    if (event.key === 'Enter') {
      this.onNoteCommit(to, input.value);
      return;
    }
    if (event.key === 'Escape') {
      event.stopPropagation();
      input.value = note;
      this.editing.set(null);
    }
  }

  protected clear(): void {
    this.graph.set(emptyKoGraph());
  }

  protected fill(side: KoSide): void {
    const keys = this.keys()[side];
    this.graph.update((graph) =>
      keys.reduce(
        (next, key) =>
          koIsPlaying(koState(next, key))
            ? next
            : setKoState(next, key, 'played'),
        graph,
      ),
    );
  }

  private commitOpenNote(): KoGraph {
    const editing = this.editing();
    const input = this.noteInput();
    if (editing && input) {
      this.graph.update((graph) =>
        setKoNote(graph, editing, input.nativeElement.value),
      );
    }
    return this.graph();
  }

  private cycle(key: string): void {
    this.editing.set(null);
    this.graph.update((graph) => cycleKoState(graph, key));
  }

  private measure(): void {
    const board = this.board().nativeElement;
    const base = board.getBoundingClientRect();
    const next: Record<string, Anchor> = {};

    for (const card of this.cards()) {
      const element = card.nativeElement;
      const key = element.dataset['koKey'];
      if (!key) continue;
      const rect = element.getBoundingClientRect();
      const left = rect.left - base.left;
      next[key] = {
        side: element.dataset['koSide'] as KoSide,
        left,
        right: left + rect.width,
        cx: left + rect.width / 2,
        cy: rect.top - base.top + rect.height / 2,
      };
    }

    this.anchors.set(next);
    this.boardWidth.set(base.width);
  }

  private toBoard(clientX: number, clientY: number): Point {
    const base = this.board().nativeElement.getBoundingClientRect();
    return { x: clientX - base.left, y: clientY - base.top };
  }

  private keyAt(clientX: number, clientY: number): string | null {
    const element = document.elementFromPoint(clientX, clientY);
    const card = element?.closest<HTMLElement>('[data-ko-key]');
    return card?.dataset['koKey'] ?? null;
  }
}
