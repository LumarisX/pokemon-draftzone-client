import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { StatScores, StatsTable, Type } from '@pdz/shared/data';
import { StatStripComponent } from '@pdz/shared/data/stat-table/stat-strip.component';
import { StatTableStats } from '@pdz/shared/data/stat-table/stat-table';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { TierPokemonAddon } from '@pdz/features/tier-lists/tier-list.model';
import {
  DataService,
  PokemonSearchMoveData,
} from '@pdz/core/services/data.service';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SortHeaderComponent } from '@pdz/shared/data/sort/sort-header.component';
import { Sort, SortDirective } from '@pdz/shared/data/sort/sort.directive';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { makeBanString } from '@pdz/features/tier-lists/tier-list/tier-list.utils';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';

export interface PokemonDialogButton {
  label: string;
  result: unknown;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}

export interface PokemonDialogPokemon {
  id: string;
  name: string;
  types: Type[];
  abilities?: string[];
  stats: StatsTable;
  bst: number;
  scores?: StatScores;
  banned?: { moves?: string[]; abilities?: string[]; tera?: true };
  addons?: TierPokemonAddon[];
  moves?: PokemonSearchMoveData[];
}

export interface PokemonDialogData {
  pokemon: PokemonDialogPokemon;
  tier?: { name: string; cost?: number };
  isDrafted?: boolean;
  buttons?: PokemonDialogButton[];
  rulesetId?: string;
  prev?: PokemonDialogData;
  next?: PokemonDialogData;
}

export type PokemonDialogResult = unknown;

type DialogTab = 'overview' | 'moves';

type MovesLoad = PokemonSearchMoveData[] | 'loading' | 'error';

type MovesView = PokemonSearchMoveData[] | 'loading' | 'error' | 'unavailable';

const DEFAULT_MOVE_SORT: Sort = { active: 'name', direction: 'asc' };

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
  selector: 'pdz-pokemon-dialog',
  imports: [
    FormsModule,
    ButtonComponent,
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
  templateUrl: './pokemon-dialog.component.html',
  styleUrl: './pokemon-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonDialogComponent {
  private readonly dataService = inject(DataService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly ref = inject(DialogRef) as DialogRef<PokemonDialogResult>;

  readonly data = signal(inject<PokemonDialogData>(DIALOG_DATA));
  readonly pokemon = computed(() => this.data().pokemon);
  readonly tab = signal<DialogTab>('overview');
  readonly moveSearch = signal('');
  readonly moveSort = signal<Sort>(DEFAULT_MOVE_SORT);
  private readonly moveLoads = signal(new Map<string, MovesLoad>());

  readonly stripStats = computed<StatTableStats>(() => {
    const { stats, bst, scores } = this.pokemon();
    return { baseStats: stats, bst, scores };
  });

  readonly bannedAbilities = computed(
    () => new Set(this.pokemon().banned?.abilities ?? []),
  );

  readonly banText = computed(() => {
    const banned = this.pokemon().banned;
    return banned ? makeBanString(banned) : null;
  });

  readonly movesView = computed<MovesView>(() => {
    const pokemon = this.pokemon();
    if (pokemon.moves) return pokemon.moves;
    if (!this.data().rulesetId) return 'unavailable';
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
    this.syncHeading();
  }

  isStab(type: string | undefined): boolean {
    return !!type && this.stabTypes().has(type);
  }

  categoryIcon(category: string | undefined): string {
    return `/assets/icons/moves/move-${(category ?? 'status').toLowerCase()}.png`;
  }

  accuracyText(move: PokemonSearchMoveData): string | number {
    return typeof move.accuracy === 'number' ? move.accuracy : '—';
  }

  clickButton(result: unknown): void {
    this.ref.close(result);
  }

  selectTab(tab: DialogTab): void {
    this.tab.set(tab);
    if (tab === 'moves') this.loadMoves();
  }

  navigate(direction: 'prev' | 'next'): void {
    const target = this.data()[direction];
    if (!target) return;
    this.data.set(target);
    this.moveSearch.set('');
    this.syncHeading();
    if (this.tab() === 'moves') this.loadMoves();
  }

  retryMoves(): void {
    this.loadMoves(true);
  }

  private syncHeading(): void {
    this.ref.update({ heading: this.pokemon().name });
  }

  private loadMoves(retry = false): void {
    const { pokemon, rulesetId } = this.data();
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
