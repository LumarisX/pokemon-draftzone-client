import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import type { LearnsetMove } from '@pdz/features/teambuilder/data/teambuilder.models';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { toID } from '@pdz/sets';
import type { Hit } from '../calc/damage';
import { SetHitComponent } from './set-hit.component';
import { MatchupStore } from '../state/matchup-store';

type MoveSort = 'best' | 'name' | 'type' | 'power' | 'accuracy';

interface MoveRow {
  readonly move: LearnsetMove;
  readonly hit: Hit | null;
  readonly chosen: boolean;
}

const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

@Component({
  selector: 'pdz-set-moves',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    SetHitComponent,
    PokemonTypeComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
  ],
  templateUrl: './set-moves.component.html',
  styleUrl: './set-moves.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetMovesComponent {
  protected readonly builder = inject(MatchupStore);
  protected readonly store = this.builder.team;
  protected readonly query = signal('');
  protected readonly sort = signal<MoveSort>('best');
  protected readonly slot = signal(0);
  protected readonly columns: readonly { id: MoveSort; label: string }[] = [
    { id: 'type', label: 'Type' },
    { id: 'name', label: 'Move' },
    { id: 'power', label: 'Power' },
    { id: 'accuracy', label: 'Acc' },
  ];

  protected readonly learnset = computed(() => {
    const set = this.store.activeSet();
    return set ? this.builder.learnsets().get(set.id) : undefined;
  });
  protected readonly failed = computed(() =>
    this.builder.failed().has(this.store.activeSet()?.id ?? ''),
  );

  protected readonly slots = computed(() => {
    const learnset = this.learnset() ?? [];
    return (this.store.activeSet()?.moves ?? []).map((id, index) => ({
      index,
      id,
      move: id ? (learnset.find((move) => move.id === toID(id)) ?? null) : null,
    }));
  });

  protected readonly rows = computed<MoveRow[]>(() => {
    const set = this.store.activeSet();
    if (!set) return [];
    const terms = this.query().trim().split(/\s+/).filter(Boolean);
    const chosen = new Set(set.moves.map((id) => (id ? toID(id) : '')));
    const moves = (this.learnset() ?? []).filter((move) =>
      terms.every((term) => matches(move, term)),
    );
    const hits = this.builder.dealTo(set, moves);
    const rows = moves.map((move) => ({
      move,
      hit: hits.get(move.id) ?? null,
      chosen: chosen.has(move.id),
    }));
    return rows.sort(COMPARE[this.sort()]);
  });

  constructor() {
    effect(() => {
      const id = this.activeId();
      untracked(() => {
        this.query.set('');
        this.slot.set(id ? this.firstEmpty() : 0);
      });
    });
  }

  private readonly activeId = computed(() => this.store.activeSet()?.id);

  private firstEmpty(): number {
    return Math.max(0, this.store.activeSet()?.moves.indexOf(null) ?? 0);
  }

  protected wasDealt(move: LearnsetMove): Hit | null | undefined {
    const before = this.builder.previousDeals();
    return before ? (before.get(move.id) ?? null) : undefined;
  }

  protected choose(move: LearnsetMove): void {
    this.store.toggleMove(this.slot(), move.id);
    const next = this.store.activeSet()?.moves.indexOf(null) ?? -1;
    if (next >= 0) this.slot.set(next);
  }

  protected clear(index: number): void {
    this.store.updateActive((set) => ({
      ...set,
      moves: set.moves.map((move, slot) => (slot === index ? null : move)),
    }));
    this.slot.set(index);
  }

  protected accuracy(move: LearnsetMove): string {
    return move.accuracy === true ? '–' : `${move.accuracy}`;
  }

  protected category(move: LearnsetMove): string {
    return move.category.toLowerCase();
  }
}

function matches(move: LearnsetMove, term: string): boolean {
  const inverse = term.startsWith('!');
  const needle = clean(term);
  if (!needle) return true;
  const found = [move.name, move.type, move.category, ...move.tags].some(
    (text) => clean(text).includes(needle),
  );
  return found !== inverse;
}

const accuracyOf = (move: LearnsetMove) =>
  move.accuracy === true ? 101 : move.accuracy;

const best = (a: MoveRow, b: MoveRow) =>
  (b.hit?.average ?? -1) - (a.hit?.average ?? -1) ||
  b.move.strength - a.move.strength;

const COMPARE: Record<MoveSort, (a: MoveRow, b: MoveRow) => number> = {
  best,
  name: (a, b) => a.move.name.localeCompare(b.move.name),
  type: (a, b) => a.move.type.localeCompare(b.move.type) || best(a, b),
  power: (a, b) => b.move.basePower - a.move.basePower,
  accuracy: (a, b) => accuracyOf(b.move) - accuracyOf(a.move),
};
