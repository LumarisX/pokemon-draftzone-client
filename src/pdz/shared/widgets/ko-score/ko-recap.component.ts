import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { ResultBoxComponent } from '@pdz/shared/data/result-box/result-box.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { KoGraphPokemon, KoGraphRosters } from './ko-graph.component';
import {
  KO_SIDES,
  KO_STATE_LABELS,
  KoGraph,
  KoNodeState,
  KoSide,
  incomingKo,
  koIsPlaying,
  koKey,
  koState,
  outgoingKos,
} from './ko-graph.model';
import {
  KO_WIRE_TONES,
  KoBoardMeasure,
  KoWire,
  KoWireTone,
  innerPoint,
  koWires,
  measureKoBoard,
} from './ko-wires';

export type KoRecapGame = {
  rosters: KoGraphRosters;
  graph: KoGraph;
  kills: Readonly<Record<string, number>> | null;
};

type RecapNode = {
  key: string;
  pokemon: KoGraphPokemon;
  name: string;
  state: KoNodeState;
  kills: number;
  description: string;
};

type RecapTarget = { kind: 'mon' | 'wire'; key: string };

type RecapChip = {
  key: string;
  tone: KoWireTone | null;
  x: number;
  y: number;
  who: string | null;
  how: string;
};

let instances = 0;

@Component({
  selector: 'pdz-ko-recap',
  templateUrl: './ko-recap.component.html',
  styleUrl: './ko-recap.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ResultBoxComponent, SpriteComponent],
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'clear()',
  },
})
export class KoRecapComponent {
  readonly game = input.required<KoRecapGame>();
  readonly sideNames = input.required<Record<KoSide, string>>();

  private readonly board = viewChild.required<ElementRef<HTMLElement>>('board');
  private readonly cards = viewChildren<ElementRef<HTMLElement>>('monCard');

  private readonly layout = signal<KoBoardMeasure>({ anchors: {}, width: 0 });
  private readonly hovered = signal<RecapTarget | null>(null);
  private readonly pinned = signal<RecapTarget | null>(null);

  protected readonly sides = KO_SIDES;
  protected readonly tones = KO_WIRE_TONES;
  protected readonly slots = { side1: 'team1', side2: 'team2' } as const;
  protected readonly markerPrefix = `ko-recap-${++instances}`;

  protected readonly active = computed(() => this.hovered() ?? this.pinned());

  protected readonly nodes = computed<Record<KoSide, RecapNode[]>>(() => {
    const { rosters, graph, kills } = this.game();
    const names = this.names();
    const build = (side: KoSide) =>
      rosters[side].map((pokemon): RecapNode => {
        const key = koKey(side, pokemon.id);
        return {
          key,
          pokemon,
          name: names[key],
          state: koState(graph, key),
          kills: kills?.[key] ?? 0,
          description: this.describe(key),
        };
      });
    return { side1: build('side1'), side2: build('side2') };
  });

  protected readonly lineup = computed(() =>
    this.nodesWhere((node) => koIsPlaying(node.state)),
  );

  protected readonly bench = computed(() =>
    this.nodesWhere((node) => !koIsPlaying(node.state)),
  );

  protected readonly hasBench = computed(() =>
    KO_SIDES.some((side) => this.bench()[side].length > 0),
  );

  protected readonly lineupKnown = computed(() =>
    KO_SIDES.some((side) => this.lineup()[side].length > 0),
  );

  protected readonly wires = computed(() =>
    koWires(this.game().graph.edges, this.layout()),
  );

  protected readonly litWires = computed(() => {
    const active = this.active();
    if (!active) return [];
    return this.wires().filter((wire) =>
      active.kind === 'wire'
        ? wire.to === active.key
        : wire.to === active.key || wire.from === active.key,
    );
  });

  protected readonly lit = computed(
    () => new Set(this.litWires().map((wire) => wire.to)),
  );

  protected readonly chips = computed<RecapChip[]>(() => {
    const active = this.active();
    if (!active) return [];
    const wires = this.litWires();
    if (!wires.length) return this.loneChip(active.key);
    return wires.map((wire) => ({
      key: wire.to,
      tone: wire.tone,
      x: wire.label.x,
      y: wire.label.y,
      who: wire.to === active.key ? this.who(wire) : null,
      how: this.how(wire),
    }));
  });

  private readonly names = computed<Record<string, string>>(() => {
    const { rosters } = this.game();
    return Object.fromEntries(
      KO_SIDES.flatMap((side) =>
        rosters[side].map((pokemon) => [
          koKey(side, pokemon.id),
          pokemon.nickname || pokemon.name,
        ]),
      ),
    );
  });

  constructor() {
    const observer = new ResizeObserver(() => this.measure());

    effect(() => {
      const cards = this.cards();
      this.game();
      observer.disconnect();
      observer.observe(this.board().nativeElement);
      cards.forEach((card) => observer.observe(card.nativeElement));
      this.measure();
    });

    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  protected onEnter(event: PointerEvent, target: RecapTarget): void {
    if (event.pointerType === 'mouse') this.hovered.set(target);
  }

  protected onLeave(): void {
    this.hovered.set(null);
  }

  protected onFocus(event: FocusEvent, target: RecapTarget): void {
    if ((event.target as HTMLElement).matches(':focus-visible'))
      this.hovered.set(target);
  }

  protected onPick(target: RecapTarget): void {
    const pinned = this.pinned();
    const same = pinned?.kind === target.kind && pinned.key === target.key;
    this.pinned.set(same ? null : target);
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.pinned()) return;
    const hit = (event.target as Element | null)?.closest('[data-recap-hit]');
    if (!hit || !this.board().nativeElement.contains(hit)) this.pinned.set(null);
  }

  protected clear(): void {
    this.hovered.set(null);
    this.pinned.set(null);
  }

  private nodesWhere(
    keep: (node: RecapNode) => boolean,
  ): Record<KoSide, RecapNode[]> {
    const nodes = this.nodes();
    return {
      side1: nodes.side1.filter(keep),
      side2: nodes.side2.filter(keep),
    };
  }

  private who(wire: KoWire): string {
    const names = this.names();
    return wire.kind === 'self'
      ? `${names[wire.to]} fainted on its own`
      : `${names[wire.from]} KO’d ${names[wire.to]}`;
  }

  private how(wire: KoWire): string {
    if (wire.note) return wire.note;
    if (wire.kind === 'self') return 'Self KO';
    if (wire.kind === 'team') return 'Teammate KO';
    return wire.indirect ? 'Indirect KO' : 'Direct KO';
  }

  private loneChip(key: string): RecapChip[] {
    const anchor = this.layout().anchors[key];
    const { graph, kills } = this.game();
    if (!anchor) return [];
    const count = kills?.[key] ?? 0;
    const how =
      koState(graph, key) === 'fainted'
        ? 'KO not recorded'
        : count
          ? `${count} ${count === 1 ? 'KO' : 'KOs'}`
          : KO_STATE_LABELS.played;
    const { x, y } = innerPoint(anchor);
    return [{ key, tone: null, x, y, who: this.names()[key], how }];
  }

  private describe(key: string): string {
    const { graph, kills } = this.game();
    const names = this.names();
    const parts = [`${names[key]}: ${KO_STATE_LABELS[koState(graph, key)]}`];
    const incoming = incomingKo(graph, key);
    if (incoming) {
      parts.push(
        incoming.from === key
          ? 'fainted on its own'
          : `knocked out by ${names[incoming.from]}`,
      );
      if (incoming.indirect) parts.push('indirect');
      if (incoming.note) parts.push(incoming.note);
    }
    const victims = outgoingKos(graph, key).map((edge) => names[edge.to]);
    if (victims.length) parts.push(`knocked out ${victims.join(' and ')}`);
    const count = kills?.[key] ?? 0;
    if (count) parts.push(`${count} ${count === 1 ? 'KO' : 'KOs'}`);
    return parts.join(', ');
  }

  private measure(): void {
    this.layout.set(
      measureKoBoard(
        this.board().nativeElement,
        this.cards().map((card) => card.nativeElement),
      ),
    );
  }
}
