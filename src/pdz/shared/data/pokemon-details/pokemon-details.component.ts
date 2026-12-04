import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  DataService,
  PokemonSearchMoveData,
} from '@pdz/core/services/data.service';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { StatScores, StatsTable, Type } from '@pdz/shared/data';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SortHeaderComponent } from '@pdz/shared/data/sort/sort-header.component';
import { Sort, SortDirective } from '@pdz/shared/data/sort/sort.directive';
import { StatStripComponent } from '@pdz/shared/data/stat-table/stat-strip.component';
import { StatTableStats } from '@pdz/shared/data/stat-table/stat-table';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';

export interface PokemonDetailsAddon {
  cost?: number;
}

export interface PokemonDetails {
  id: string;
  name: string;
  types: Type[];
  abilities?: string[];
  stats: StatsTable;
  bst: number;
  scores?: StatScores;
  banned?: { moves?: string[]; abilities?: string[]; tera?: true };
  addons?: PokemonDetailsAddon[];
  moves?: PokemonSearchMoveData[];
  draftFormes?: Pokemon[];
}

export type PokemonDetailsTab = 'lead' | 'overview' | 'moves' | 'extra';

type MovesLoad = PokemonSearchMoveData[] | 'loading' | 'error';

type MovesView = PokemonSearchMoveData[] | 'loading' | 'error' | 'unavailable';

const DEFAULT_MOVE_SORT: Sort = { active: 'name', direction: 'asc' };

function toId(value: string | undefined): string {
  return (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function moveSortValue(
  move: PokemonSearchMoveData,
  key: string,
): string | number {
  switch (key) {
    case 'type':
      return move.type ?? '';
    case 'power':
      return move.basePower ?? 0;
    case 'accuracy':
      return typeof move.accuracy === 'number' ? move.accuracy : 101;
    case 'pp':
      return move.pp ?? 0;
    default:
      return move.name ?? '';
  }
}

@Component({
  selector: 'pdz-pokemon-details',
  imports: [
    FormsModule,
    EmptyStateComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    PokemonTypeComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
    SortDirective,
    SortHeaderComponent,
    SpriteComponent,
    StatStripComponent,
  ],
  templateUrl: './pokemon-details.component.html',
  styleUrl: './pokemon-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonDetailsComponent {
  private readonly dataService = inject(DataService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pokemon = input.required<PokemonDetails>();
  readonly rulesetId = input<string>();
  readonly tier = input<{ name: string; cost?: number } | null>(null);
  readonly isDrafted = input(false);
  readonly extraTab = input<string | null>(null);
  readonly leadTab = input<string | null>(null);

  readonly tab = linkedSignal<PokemonDetailsTab>(() =>
    this.leadTab() ? 'lead' : 'overview',
  );
  readonly moveSearch = linkedSignal({
    source: () => this.pokemon().id,
    computation: () => '',
  });
  readonly moveSort = signal<Sort>(DEFAULT_MOVE_SORT);
  private readonly moveLoads = signal(new Map<string, MovesLoad>());

  readonly stripStats = computed<StatTableStats>(() => {
    const { stats, bst, scores } = this.pokemon();
    return { baseStats: stats, bst, scores };
  });

  readonly bannedAbilities = computed(
    () => new Set(this.pokemon().banned?.abilities ?? []),
  );

  private readonly bannedMoveIds = computed(
    () => new Set((this.pokemon().banned?.moves ?? []).map(toId)),
  );

  readonly banText = computed(() => {
    const banned = this.pokemon().banned;
    if (!banned) return null;
    const bans = [
      ...(banned.tera ? ['Terastalization'] : []),
      ...(banned.moves ?? []),
    ];
    return bans.length ? `Banned: ${bans.join(', ')}` : null;
  });

  readonly movesView = computed<MovesView>(() => {
    const pokemon = this.pokemon();
    if (pokemon.moves) return pokemon.moves;
    if (!this.rulesetId()) return 'unavailable';
    return this.moveLoads().get(pokemon.id) ?? 'loading';
  });

  readonly sortedMoves = computed(() => {
    const view = this.movesView();
    if (!Array.isArray(view)) return [];
    const query = this.moveSearch().toLowerCase().trim();
    const filtered = query
      ? view.filter((move) => move.name?.toLowerCase().includes(query))
      : view;
    const sort = this.moveSort().direction
      ? this.moveSort()
      : DEFAULT_MOVE_SORT;
    const sign = sort.direction === 'desc' ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const left = moveSortValue(a, sort.active);
      const right = moveSortValue(b, sort.active);
      const cmp =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right));
      return cmp * sign;
    });
  });

  private readonly stabTypes = computed(
    () => new Set<string>(this.pokemon().types),
  );

  constructor() {
    effect(() => {
      if (this.tab() !== 'moves') return;
      const pokemon = this.pokemon();
      const rulesetId = this.rulesetId();
      untracked(() => this.loadMoves(pokemon, rulesetId));
    });
  }

  isStab(type: string | undefined): boolean {
    return !!type && this.stabTypes().has(type);
  }

  isMoveBanned(move: PokemonSearchMoveData): boolean {
    const banned = this.bannedMoveIds();
    return banned.has(toId(move.id)) || banned.has(toId(move.name));
  }

  categoryIcon(category: string | undefined): string {
    return `/assets/icons/moves/move-${(category ?? 'status').toLowerCase()}.png`;
  }

  accuracyText(move: PokemonSearchMoveData): string | number {
    return typeof move.accuracy === 'number' ? move.accuracy : '—';
  }

  selectTab(tab: PokemonDetailsTab): void {
    this.tab.set(tab);
  }

  retryMoves(): void {
    this.loadMoves(this.pokemon(), this.rulesetId(), true);
  }

  private loadMoves(
    pokemon: PokemonDetails,
    rulesetId: string | undefined,
    retry = false,
  ): void {
    if (pokemon.moves || !rulesetId) return;
    const current = this.moveLoads().get(pokemon.id);
    if (current && !(retry && current === 'error')) return;

    this.setMoves(pokemon.id, 'loading');
    this.dataService
      .getPokemonMoves(rulesetId, pokemon.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (moves) => this.setMoves(pokemon.id, moves),
        error: () => this.setMoves(pokemon.id, 'error'),
      });
  }

  private setMoves(id: string, load: MovesLoad): void {
    this.moveLoads.update((loads) => new Map(loads).set(id, load));
  }
}
