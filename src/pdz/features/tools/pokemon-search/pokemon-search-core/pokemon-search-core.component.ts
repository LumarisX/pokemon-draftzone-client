import { Clipboard } from '@angular/cdk/clipboard';
import { Location } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  EventEmitter,
  inject,
  input,
  linkedSignal,
  OnInit,
  Output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DEFAULT_RULESET } from '@pdz/core/rulesets';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  DataService,
  PokemonFullData,
  PokemonLearnsets,
  PokemonSearchMoveData,
} from '@pdz/core/services/data.service';
import { TelemetryService } from '@pdz/core/telemetry/telemetry.service';
import { safeStorage } from '@pdz/core/utils/storage';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { StatScores, StatsTable } from '@pdz/shared/data';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import {
  StatTableEntry,
  StatTableSort,
} from '@pdz/shared/data/stat-table/stat-table';
import { StatTableRowComponent } from '@pdz/shared/data/stat-table/stat-table-row.component';
import { StatTableComponent } from '@pdz/shared/data/stat-table/stat-table.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import {
  PokemonDialogComponent,
  PokemonDialogData,
} from '@pdz/shared/dialogs/pokemon-dialog/pokemon-dialog.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { combineLatest, of } from 'rxjs';
import { catchError, map, startWith, switchMap } from 'rxjs/operators';
import {
  compileQuery,
  compileQuick,
  moveNames,
  fieldDefinition as getFieldDefinition,
  pokemonIndex,
  PokemonPredicate,
  QUICK_MOVE_MIN_LENGTH,
  QuickRank,
  withoutBannedAbilities,
} from '../engine/search-engine';
import { FilterEditorComponent } from '../filter-editor/filter-editor.component';
import { filterLabel, filterValueLabel } from '../filter-label';
import { InViewDirective } from '../in-view.directive';
import {
  FIELD_CATEGORIES,
  FIELD_DEFINITIONS,
  FieldDefinition,
  LegacySearchPokemonRequest,
  SearchField,
  SearchFieldType,
  SearchFilter,
  SearchLogicalMode,
  FieldCombine,
  combineFor,
  isCombinable,
  SearchPokemonRequest,
} from '../pokemon-search.types';
import {
  FitBudget,
  FitPokemon,
  FitPreset,
  isAffordable,
  rankByFit,
} from '../recommend/rank-by-fit';
import { SaveSearchesServices } from '../save-searches.service';

export type SearchPoolEntry = {
  tier: string;
  cost: number | null;
  rank?: number;
  scores?: StatScores;
  bannedAbilities?: readonly string[];
};

export type SearchOwner = { teamName: string; teamLogo?: string };

export type SearchBudget = { left: number; requiredLeft: number };

type SortFieldOption = {
  value: string;
  label: string;
  defaultDir: 'asc' | 'desc';
};

type ResultCard = {
  pokemon: PokemonFullData;
  owner: SearchOwner | null;
  label: string | null;
  entry: StatTableEntry;
  sortValue: string | number;
  taken: boolean;
  affordable: boolean;
  addLabel: string;
};

type Matcher = { test: PokemonPredicate; rank?: QuickRank };

type ListState = {
  list: PokemonFullData[] | null;
  loading: boolean;
  error: string;
};

type LearnsetState = {
  learnsets: PokemonLearnsets | null;
  loading: boolean;
  failed: boolean;
};

const LIST_LOADING: ListState = { list: null, loading: true, error: '' };
const LEARNSETS_LOADING: LearnsetState = {
  learnsets: null,
  loading: true,
  failed: false,
};

const RESULT_PAGE = 60;

const FIT_SORT: SortFieldOption = {
  value: 'fit',
  label: 'Best Fit',
  defaultDir: 'desc',
};

const POOL_SORT = 'cost';

const SORT_FIELD_OPTIONS: SortFieldOption[] = [
  { value: 'num', label: 'Dex #', defaultDir: 'asc' },
  { value: 'name', label: 'Name', defaultDir: 'asc' },
  { value: 'bst', label: 'BST', defaultDir: 'desc' },
  { value: 'overall', label: 'Overall Score', defaultDir: 'desc' },
  { value: 'power', label: 'Power Score', defaultDir: 'desc' },
  { value: 'bulk', label: 'Bulk Score', defaultDir: 'desc' },
  { value: 'speed', label: 'Speed Score', defaultDir: 'desc' },
  { value: 'hp', label: 'HP', defaultDir: 'desc' },
  { value: 'atk', label: 'Attack', defaultDir: 'desc' },
  { value: 'def', label: 'Defense', defaultDir: 'desc' },
  { value: 'spa', label: 'Sp. Atk', defaultDir: 'desc' },
  { value: 'spd', label: 'Sp. Def', defaultDir: 'desc' },
  { value: 'spe', label: 'Speed', defaultDir: 'desc' },
  { value: 'weightkg', label: 'Weight', defaultDir: 'desc' },
];

const STAT_LIST: { key: keyof StatsTable; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'Atk' },
  { key: 'def', label: 'Def' },
  { key: 'spa', label: 'SpA' },
  { key: 'spd', label: 'SpD' },
  { key: 'spe', label: 'Spe' },
];

const VIEW_MODE_KEY = 'pokemonSearchView';

function storedViewMode(): 'grid' | 'list' {
  return safeStorage.get(VIEW_MODE_KEY) === 'grid' ? 'grid' : 'list';
}

@Component({
  selector: 'pdz-pokemon-search-core',
  imports: [
    FormsModule,
    SpriteComponent,
    IconComponent,
    StatTableComponent,
    StatTableRowComponent,
    FilterEditorComponent,
    RulesetSelectComponent,
    ButtonComponent,
    SelectComponent,
    SelectOptionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    FieldComponent,
    InputDirective,
    EmptyStateComponent,
    SkeletonLayoutComponent,
    InViewDirective,
  ],
  templateUrl: './pokemon-search-core.component.html',
  styleUrl: './pokemon-search-core.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonSearchCoreComponent implements OnInit {
  private dialogs = inject(DialogService);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private dataService = inject(DataService);
  private bookmarkService = inject(SaveSearchesServices);
  private destroyRef = inject(DestroyRef);
  private clipboard = inject(Clipboard);
  private toast = inject(ToastService);
  private telemetry = inject(TelemetryService);
  private searchCounted = false;
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  private lastAppliedQuerySignature = '';

  readonly fields = FIELD_DEFINITIONS;

  readonly rulesetId = input<string>();
  readonly embedded = input(false, { transform: booleanAttribute });
  readonly selectable = input(false, { transform: booleanAttribute });
  readonly takenIds = input<readonly string[]>([]);
  readonly pool = input<ReadonlyMap<string, SearchPoolEntry> | null>(null);
  readonly owners = input<ReadonlyMap<string, SearchOwner> | null>(null);
  readonly team = input<readonly string[] | null>(null);
  readonly budget = input<SearchBudget | null>(null);

  @Output() pokemonSelected = new EventEmitter<{ id: string; name: string }>();

  readonly ruleset = linkedSignal(() => this.rulesetId() || DEFAULT_RULESET);
  private selectedFormat = 'Singles';

  readonly quickName = signal('');
  private readonly quickQuery = signal('');
  private readonly quickText = computed(() => this.quickQuery().trim());
  readonly combine = signal<FieldCombine>({});
  readonly filters = signal<SearchFilter[]>([]);

  readonly editing = signal<{
    field: SearchField;
    index: number | null;
  } | null>(null);

  readonly editingIndex = computed(() => this.editing()?.index ?? null);

  readonly editingFilter = computed(() => {
    const index = this.editingIndex();
    return index === null ? null : (this.filters()[index] ?? null);
  });

  readonly sortField = signal('num');
  readonly sortDir = signal<'asc' | 'desc'>('asc');
  readonly fitPreset = signal<FitPreset>('balanced');
  readonly availability = signal<'all' | 'available'>('all');
  readonly viewMode = signal<'grid' | 'list'>(storedViewMode());

  readonly tableSort = computed<StatTableSort>(() => ({
    active: this.sortField(),
    direction: this.sortDir(),
  }));

  readonly copyLinkSuccess = signal(false);
  readonly isBookmarked = signal(false);

  readonly fitPresets: { value: FitPreset; label: string }[] = [
    { value: 'balanced', label: 'Balanced' },
    { value: 'offense', label: 'Offense' },
    { value: 'bulk', label: 'Bulk' },
    { value: 'speed', label: 'Speed' },
  ];

  private readonly reload = signal(0);

  private readonly source = combineLatest([
    toObservable(this.ruleset),
    toObservable(this.reload),
  ]);

  private readonly listState = toSignal(
    this.source.pipe(
      switchMap(([ruleset]) =>
        this.dataService.getPokemonList(ruleset).pipe(
          map((list): ListState => ({ list, loading: false, error: '' })),
          catchError((error) =>
            of<ListState>({
              list: null,
              loading: false,
              error: apiErrorMessage(error, 'Could not load Pokémon.'),
            }),
          ),
          startWith<ListState>(LIST_LOADING),
        ),
      ),
    ),
    { initialValue: LIST_LOADING },
  );

  private readonly learnsetState = toSignal(
    this.source.pipe(
      switchMap(([ruleset]) =>
        this.dataService.getLearnsets(ruleset).pipe(
          map(
            (learnsets): LearnsetState => ({
              learnsets,
              loading: false,
              failed: false,
            }),
          ),
          catchError(() =>
            of<LearnsetState>({ learnsets: null, loading: false, failed: true }),
          ),
          startWith<LearnsetState>(LEARNSETS_LOADING),
        ),
      ),
    ),
    { initialValue: LEARNSETS_LOADING },
  );

  private readonly index = computed(() => {
    const list = this.listState().list;
    if (!list) return null;
    return pokemonIndex(
      withoutBannedAbilities(list, this.pool()),
      this.learnsetState().learnsets,
    );
  });

  private readonly needsMoves = computed(
    () =>
      this.quickText().length >= QUICK_MOVE_MIN_LENGTH ||
      this.activeFilters().some((filter) => filter.field === 'learns'),
  );

  private readonly movesMissing = computed(
    () => this.needsMoves() && !this.index()?.hasMoves,
  );

  readonly isLoading = computed(
    () =>
      this.listState().loading ||
      (this.movesMissing() && this.learnsetState().loading),
  );
  readonly loadError = computed(() => this.listState().error);
  readonly movesError = computed(
    () => this.movesMissing() && this.learnsetState().failed,
  );

  private readonly takenIdSet = computed(() => new Set(this.takenIds()));

  readonly hasCosts = computed(() => {
    const pool = this.pool();
    if (!pool) return false;
    for (const entry of pool.values()) if (entry.cost !== null) return true;
    return false;
  });

  readonly canFit = computed(() => this.embedded() && this.team() !== null);

  readonly isFitting = computed(
    () => this.sortField() === FIT_SORT.value && this.canFit(),
  );

  readonly poolSortLabel = computed(() =>
    this.pool()?.size ? (this.hasCosts() ? 'Cost' : 'Tier') : null,
  );

  readonly sortOptions = computed<SortFieldOption[]>(() => {
    const poolLabel = this.poolSortLabel();
    return [
      ...(this.canFit() ? [FIT_SORT] : []),
      ...(poolLabel
        ? [{ value: POOL_SORT, label: poolLabel, defaultDir: 'desc' as const }]
        : []),
      ...SORT_FIELD_OPTIONS,
    ];
  });

  private readonly scoresOf = computed(() => {
    const pool = this.pool();
    return (pokemon: PokemonFullData): StatScores | undefined =>
      pool?.get(pokemon.id)?.scores ?? pokemon.scores;
  });

  readonly activeFilters = computed(() =>
    this.filters()
      .filter((filter) => hasPrimitiveValue(filter.value))
      .map((filter) => ({
        field: filter.field,
        operator: filter.operator,
        value: filter.value,
      })),
  );

  private readonly matcher = computed<Matcher | null>(() => {
    const index = this.index();
    if (!index) return null;
    const text = this.quickText();
    const searches = this.activeFilters();
    const rank = text ? compileQuick(text, index) : undefined;
    const pool = this.pool();
    const filter = searches.length
      ? compileQuery(
          { searches, combine: this.combine() },
          index,
          this.scoresOf(),
          pool ? (pokemon) => pool.get(pokemon.id) : undefined,
        )
      : undefined;
    if (!rank && !filter) return null;
    return {
      test: (pokemon) =>
        (!rank || rank(pokemon) >= 0) && (!filter || filter(pokemon)),
      rank,
    };
  });

  readonly fieldGroups = computed(() => {
    const available = (field: FieldDefinition) =>
      field.requires === 'cost'
        ? this.hasCosts()
        : field.requires === 'pool'
          ? !!this.pool()?.size
          : true;
    return FIELD_CATEGORIES.map((category) => ({
      category,
      fields: FIELD_DEFINITIONS.filter(
        (field) => (field.category ?? 'Other') === category && available(field),
      ),
    })).filter((group) => group.fields.length > 0);
  });

  readonly hasQuery = computed(
    () => !!this.quickName().trim() || this.filters().length > 0,
  );

  readonly fieldSets = computed(() => {
    const combine = this.combine();
    const items = new Map<SearchField, { filter: SearchFilter; index: number }[]>();
    this.filters().forEach((filter, index) => {
      items.set(filter.field, [...(items.get(filter.field) ?? []), { filter, index }]);
    });
    return new Map(
      [...items].map(([field, entries]) => [
        field,
        {
          items: entries,
          filters: entries.map((entry) => entry.filter),
          summary: entries.map((entry) => filterValueLabel(entry.filter)).join(', '),
          combinable: entries.filter((entry) => isCombinable(entry.filter)).length > 1,
          mode: combineFor(field, combine),
        },
      ]),
    );
  });

  readonly valueOptions = computed<ReadonlyMap<SearchField, readonly string[]>>(() => {
    const list = this.base();
    const moves =
      this.learnsetState().learnsets?.moves.map((move) => move.name) ??
      list.flatMap(moveNames);
    return new Map<SearchField, readonly string[]>([
      ['poolTier', this.poolTiers()],
      ['abilities', uniqueSorted(list.flatMap((p) => p.abilities ?? []))],
      ['tier', uniqueSorted(list.map((p) => p.tier))],
      ['natDexTier', uniqueSorted(list.map((p) => p.natDexTier))],
      ['doublesTier', uniqueSorted(list.map((p) => p.doublesTier))],
      ['eggGroups', uniqueSorted(list.flatMap((p) => p.eggGroups ?? []))],
      ['prevo', uniqueSorted(list.map((p) => p.prevo))],
      ['evos', uniqueSorted(list.flatMap((p) => p.evos ?? []))],
      ['learns', uniqueSorted(moves)],
    ]);
  });

  private readonly poolTiers = computed(() => {
    const entries = [...(this.pool()?.values() ?? [])].filter(
      (entry) => !!entry.tier,
    );
    entries.sort(
      (a, b) =>
        (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER),
    );
    return [...new Set(entries.map((entry) => entry.tier))];
  });

  readonly noFilters: readonly SearchFilter[] = [];

  readonly rovingField = linkedSignal<SearchField>(
    () => this.fieldGroups()[0].fields[0].key,
  );

  readonly activeFields = computed(
    () => new Set(this.activeFilters().map((filter) => filter.field)),
  );

  private readonly base = computed(() => {
    const list = this.index()?.list ?? [];
    const pool = this.pool();
    return pool ? list.filter((pokemon) => pool.has(pokemon.id)) : list;
  });

  private readonly shown = computed(() => {
    const matcher = this.matcher();
    const matched = matcher ? this.base().filter(matcher.test) : this.base();
    const owners = this.owners();
    return owners && this.availability() === 'available'
      ? matched.filter((pokemon) => !owners.has(pokemon.id))
      : matched;
  });

  private readonly fitPool = computed(() => {
    const pool = this.draftable(this.index()?.list ?? []).map((pokemon) =>
      this.toFit(pokemon),
    );
    const costs = pool
      .map((pokemon) => pokemon.cost)
      .filter((cost): cost is number => cost != null);
    return { pool, cheapest: costs.length ? Math.min(...costs) : null };
  });

  private readonly fitBudget = computed((): FitBudget | undefined => {
    const budget = this.budget();
    const { cheapest } = this.fitPool();
    return budget && cheapest !== null ? { ...budget, cheapest } : undefined;
  });

  readonly results = computed<PokemonFullData[]>(() => {
    const shown = this.shown();
    const ordered = this.isFitting()
      ? this.fitOrder(shown)
      : this.sortByField(shown);
    const rank = this.matcher()?.rank;
    return rank ? rankFirst(ordered, rank) : ordered;
  });

  readonly statLabel = computed(() => sortedStatLabel(this.sortField()));

  readonly cards = computed<ResultCard[]>(() => {
    const owners = this.owners();
    const pool = this.pool();
    const taken = this.takenIdSet();
    const selectable = this.selectable();
    const scoresOf = this.scoresOf();
    const showValue = this.statLabel() !== null;
    const budget = selectable ? this.fitBudget() : undefined;
    return this.results().map((pokemon) => {
      const owner = owners?.get(pokemon.id) ?? null;
      const entry = pool?.get(pokemon.id);
      const affordable = isAffordable({ cost: entry?.cost ?? null }, budget);
      return {
        pokemon,
        owner,
        label: entry
          ? entry.cost === null
            ? entry.tier || null
            : `${entry.cost} pts`
          : null,
        entry: {
          name: pokemon.name,
          types: pokemon.types,
          abilities: pokemon.abilities,
          baseStats: pokemon.baseStats,
          bst: pokemon.bst,
          scores: scoresOf(pokemon),
        },
        sortValue: showValue ? this.sortValueOf(pokemon) : '',
        taken: selectable && taken.has(pokemon.id),
        affordable,
        addLabel: owner
          ? `Trade for ${pokemon.name} from ${owner.teamName}`
          : `Add ${pokemon.name} to your team`,
      };
    });
  });

  private readonly pageKey = computed(() => [
    this.matcher(),
    this.sortField(),
    this.sortDir(),
    this.fitPreset(),
    this.availability(),
    this.ruleset(),
  ]);

  private readonly visibleCount = linkedSignal({
    source: this.pageKey,
    computation: () => RESULT_PAGE,
  });

  readonly visibleCards = computed(() =>
    this.cards().slice(0, this.visibleCount()),
  );

  readonly hasMore = computed(
    () => this.cards().length > this.visibleCount(),
  );

  private readonly urlState = computed(() => {
    const searches = this.activeFilters();
    const used = this.activeFields();
    const combine = Object.fromEntries(
      Object.entries(this.combine()).filter(([field]) =>
        used.has(field as SearchField),
      ),
    );
    return {
      ruleset: this.ruleset(),
      q: this.quickText(),
      query:
        searches.length > 0
          ? JSON.stringify(
              Object.keys(combine).length ? { searches, combine } : { searches },
            )
          : null,
    };
  });

  constructor() {
    effect(() => {
      const state = this.urlState();
      if (untracked(this.embedded)) return;
      untracked(() => this.writeUrl(state));
      if (this.searchCounted || (!state.q && !state.query)) return;
      this.searchCounted = true;
      this.telemetry.action('pokemon-searched');
    });
  }

  ngOnInit(): void {
    if (this.embedded()) {
      if (this.canFit()) {
        this.sortField.set(FIT_SORT.value);
        this.sortDir.set(FIT_SORT.defaultDir);
      }
      return;
    }

    this.checkIfBookmarked();
    const unlisten = this.location.onUrlChange(() => this.checkIfBookmarked());
    this.destroyRef.onDestroy(unlisten);
    this.bookmarkService.changed$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.checkIfBookmarked());

    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyParams(params));
  }

  private applyParams(params: Record<string, string>): void {
    if (params['format']) this.selectedFormat = params['format'];
    if (!this.rulesetId() && params['ruleset'])
      this.ruleset.set(params['ruleset']);

    const q = (params['q'] ?? '').trim();
    const parsed = params['query'] ? parseIncomingQuery(params['query']) : null;
    if (!q && !parsed) return;
    const signature = JSON.stringify([q, parsed]);
    if (signature === this.lastAppliedQuerySignature) return;
    this.lastAppliedQuerySignature = signature;
    this.quickName.set(q);
    this.quickQuery.set(q);
    if (parsed) this.applyRequest(parsed);
    else this.filters.set([]);
  }

  copyLink(): void {
    if (!this.clipboard.copy(window.location.href)) {
      this.toast.error('Could not copy the link.');
      return;
    }
    this.copyLinkSuccess.set(true);
    setTimeout(() => this.copyLinkSuccess.set(false), 2000);
  }

  toggleBookmark(): void {
    const key = SaveSearchesServices.getSearchKey();
    if (!key) return;
    this.isBookmarked.set(
      this.bookmarkService.toggle(key, window.location.href),
    );
  }

  private checkIfBookmarked(): void {
    this.isBookmarked.set(
      this.bookmarkService.isBookmarked(SaveSearchesServices.getSearchKey()),
    );
  }

  submitQuick(): void {
    this.quickQuery.set(this.quickName());
  }

  setQuickName(value: string): void {
    this.quickName.set(value);
    if (!value.trim()) this.quickQuery.set('');
  }

  isOpen(field: SearchField): boolean {
    return this.editing()?.field === field;
  }

  removeFilterValue(filter: SearchFilter): void {
    const index = this.filters().indexOf(filter);
    if (index >= 0) this.removeFilter(index);
  }

  onFieldKeydown(event: KeyboardEvent): void {
    const step = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity }[
      event.key
    ];
    if (step === undefined) return;
    const rows = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLButtonElement>(
        '.pokemon-search__field-row',
      ),
    );
    const current = rows.indexOf(event.target as HTMLButtonElement);
    if (current < 0) return;
    event.preventDefault();
    const next = Math.min(rows.length - 1, Math.max(0, current + step));
    rows[next].focus();
  }

  setCombine(field: SearchField, mode: SearchLogicalMode | null): void {
    if (mode) this.combine.update((combine) => ({ ...combine, [field]: mode }));
  }

  valueLabel(filter: SearchFilter): string {
    return filterValueLabel(filter);
  }

  toggleField(field: SearchField): void {
    this.editing.set(this.isOpen(field) ? null : { field, index: null });
  }

  editFilter(index: number): void {
    const filter = this.filters()[index];
    if (!filter) return;
    this.editing.set({
      field: filter.field,
      index: this.editingIndex() === index ? null : index,
    });
  }

  closeEditor(): void {
    this.editing.set(null);
  }

  applyFilter(committed: SearchFilter): void {
    const index = this.editing()?.index ?? null;
    this.filters.update((filters) =>
      index !== null
        ? filters.map((filter, i) => (i === index ? committed : filter))
        : [...filters, committed],
    );
    this.editing.set({ field: committed.field, index: null });
  }

  retryLoad(): void {
    this.reload.update((n) => n + 1);
  }

  showMore(): void {
    this.visibleCount.update((n) => n + RESULT_PAGE);
  }

  removeFilter(index: number): void {
    const editing = this.editing();
    if (editing && editing.index !== null) {
      this.editing.set({
        field: editing.field,
        index:
          editing.index === index
            ? null
            : editing.index > index
              ? editing.index - 1
              : editing.index,
      });
    }
    this.filters.update((filters) => filters.filter((_, i) => i !== index));
  }

  clearSearch(): void {
    this.quickName.set('');
    this.quickQuery.set('');
    this.filters.set([]);
    this.combine.set({});
    this.closeEditor();
  }

  getPillLabel(filter: SearchFilter): string {
    return filterLabel(filter);
  }

  openSummary(pokemon: PokemonFullData): void {
    const results = this.results();
    const dataList = results.map((p) => this.buildDialogData(p));
    dataList.forEach((d, i) => {
      if (i > 0) d.prev = dataList[i - 1];
      if (i < dataList.length - 1) d.next = dataList[i + 1];
    });

    const idx = results.indexOf(pokemon);
    const data = idx >= 0 ? dataList[idx] : this.buildDialogData(pokemon);

    this.dialogs.open<PokemonDialogComponent, unknown, PokemonDialogData>(
      PokemonDialogComponent,
      { size: 'md', data },
    );
  }

  private buildDialogData(pokemon: PokemonFullData): PokemonDialogData {
    const learns = pokemon.learns;
    const moves =
      Array.isArray(learns) &&
      learns.length > 0 &&
      typeof learns[0] !== 'string'
        ? (learns as PokemonSearchMoveData[])
        : undefined;
    return {
      pokemon: {
        id: pokemon.id,
        name: pokemon.name,
        types: pokemon.types,
        abilities: pokemon.abilities,
        stats: pokemon.baseStats,
        bst: pokemon.bst,
        scores: this.scoresOf()(pokemon),
        moves,
      },
      rulesetId: this.ruleset(),
    };
  }

  setViewMode(mode: 'grid' | 'list' | null): void {
    if (!mode) return;
    this.viewMode.set(mode);
    safeStorage.set(VIEW_MODE_KEY, mode);
  }

  sortByColumn(key: string): void {
    if (this.sortField() === key) this.toggleSortDir();
    else this.setSortField(key);
  }

  selectPokemon(card: ResultCard): void {
    if (!this.selectable() || card.taken || !card.affordable) return;
    this.pokemonSelected.emit({ id: card.pokemon.id, name: card.pokemon.name });
  }

  setAvailability(value: 'all' | 'available' | null): void {
    if (value) this.availability.set(value);
  }

  setSortField(value: string): void {
    this.sortField.set(value);
    const option = this.sortOptions().find((o) => o.value === value);
    if (option) this.sortDir.set(option.defaultDir);
  }

  setFitPreset(preset: FitPreset | null): void {
    if (preset) this.fitPreset.set(preset);
  }

  toggleSortDir(): void {
    this.sortDir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
  }

  private draftable(list: readonly PokemonFullData[]): PokemonFullData[] {
    const pool = this.pool();
    if (pool?.size) return list.filter((pokemon) => pool.has(pokemon.id));
    return list.filter(
      (pokemon) =>
        !pokemon.nfe &&
        !pokemon.isMega &&
        !pokemon.isPrimal &&
        !pokemon.isGigantamax,
    );
  }

  private toFit(pokemon: PokemonFullData): FitPokemon {
    return {
      id: pokemon.id,
      name: pokemon.name,
      scores: this.scoresOf()(pokemon) ?? pokemon.scores,
      stats: pokemon.scoreStats ?? pokemon.baseStats,
      weaks: pokemon.weaks,
      resists: pokemon.resists,
      immunities: pokemon.immunities,
      cost: this.pool()?.get(pokemon.id)?.cost ?? null,
    };
  }

  private fitOrder(shown: readonly PokemonFullData[]): PokemonFullData[] {
    const byId = this.index()?.byId;
    const team = (this.team() ?? [])
      .map((id) => byId?.get(id))
      .filter((pokemon): pokemon is PokemonFullData => !!pokemon)
      .map((pokemon) => this.toFit(pokemon));
    const ranked = rankByFit(
      this.draftable(shown).map((pokemon) => this.toFit(pokemon)),
      team,
      this.fitPreset(),
      { pool: this.fitPool().pool, budget: this.fitBudget() },
    );
    const shownById = new Map(shown.map((pokemon) => [pokemon.id, pokemon]));
    const ordered = ranked
      .map((result) => shownById.get(result.pokemon.id))
      .filter((pokemon): pokemon is PokemonFullData => !!pokemon);
    return this.sortDir() === 'asc' ? ordered.reverse() : ordered;
  }

  private sortByField(shown: readonly PokemonFullData[]): PokemonFullData[] {
    const mult = this.sortDir() === 'asc' ? 1 : -1;
    const values = new Map(
      shown.map((pokemon) => [pokemon.id, this.sortValueOf(pokemon)]),
    );
    return [...shown].sort((a, b) => {
      const aVal = values.get(a.id)!;
      const bVal = values.get(b.id)!;
      if (typeof aVal === 'string' && typeof bVal === 'string')
        return aVal.localeCompare(bVal) * mult;
      return ((aVal as number) - (bVal as number)) * mult;
    });
  }

  private sortValueOf(pokemon: PokemonFullData): string | number {
    const field = this.sortField();
    switch (field) {
      case POOL_SORT: {
        const entry = this.pool()?.get(pokemon.id);
        if (this.hasCosts()) return entry?.cost ?? 0;
        return -(entry?.rank ?? Number.MAX_SAFE_INTEGER);
      }
      case 'name':
        return pokemon.name;
      case 'bst':
        return pokemon.bst;
      case 'spe':
        return pokemon.spe;
      case 'atk':
        return pokemon.atk;
      case 'def':
        return pokemon.def;
      case 'spa':
        return pokemon.spa;
      case 'spd':
        return pokemon.spd;
      case 'hp':
        return pokemon.hp;
      case 'power':
      case 'bulk':
      case 'speed':
      case 'overall':
        return this.scoresOf()(pokemon)?.[field] ?? 0;
      case 'gen':
        return pokemon.gen;
      case 'weightkg':
        return pokemon.weightkg;
      default:
        return pokemon.num;
    }
  }

  private writeUrl(state: {
    ruleset: string;
    q: string;
    query: string | null;
  }): void {
    const [currentPath, currentQuery] = this.location.path().split('?');
    if (!state.q && !state.query && !currentQuery) return;
    const queryParts = [
      `format=${encodeURIComponent(this.selectedFormat)}`,
      `ruleset=${encodeURIComponent(state.ruleset)}`,
    ];
    if (state.q) queryParts.push(`q=${encodeURIComponent(state.q)}`);
    if (state.query) {
      queryParts.push(`query=${encodeURIComponent(state.query)}`);
    }
    const next = `${currentPath}?${queryParts.join('&')}`;
    if (next !== this.location.path()) this.location.replaceState(next);
  }

  private applyRequest(request: LegacySearchPokemonRequest): void {
    this.combine.set(request.combine ?? {});
    const nextFilters = request.searches
      .map((search) => normalizeFilter(search))
      .filter((search): search is SearchFilter => Boolean(search));
    this.filters.set(nextFilters);
  }
}

function uniqueSorted(values: readonly (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((value): value is string => !!value))].sort(
    (a, b) => a.localeCompare(b),
  );
}

function rankFirst(
  ordered: PokemonFullData[],
  rank: QuickRank,
): PokemonFullData[] {
  const ranks = new Map(ordered.map((pokemon) => [pokemon.id, rank(pokemon)]));
  return [...ordered].sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)!);
}

function sortedStatLabel(sortField: string): string | null {
  switch (sortField) {
    case 'num':
    case 'name':
    case 'cost':
    case 'fit':
      return null;
    case 'bst':
      return 'BST';
    case 'power':
      return 'Power';
    case 'bulk':
      return 'Bulk';
    case 'speed':
      return 'Speed';
    case 'overall':
      return 'Overall';
    case 'weightkg':
      return 'kg';
    default:
      return STAT_LIST.find((stat) => stat.key === sortField)?.label ?? null;
  }
}

function parseIncomingQuery(
  value: string | SearchPokemonRequest,
): LegacySearchPokemonRequest | null {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as LegacySearchPokemonRequest;
  } catch {
    try {
      return JSON.parse(decodeURIComponent(trimmed)) as LegacySearchPokemonRequest;
    } catch {
      return null;
    }
  }
}

function normalizeFilter(search: SearchFilter): SearchFilter | null {
  const normalizedField =
    search.field === 'requiredItems' ? 'requiredItem' : search.field;
  const fieldDefinition = getFieldDefinition(normalizedField);
  const operator = fieldDefinition.operators.includes(search.operator)
    ? search.operator
    : fieldDefinition.operators[0];
  const coercedValue = coercePrimitive(search.value, fieldDefinition.type);
  return {
    field: fieldDefinition.key,
    operator,
    value: hasPrimitiveValue(coercedValue)
      ? coercedValue
      : getDefaultValueByType(fieldDefinition.type),
  };
}

function hasPrimitiveValue(
  value: string | number | boolean | undefined,
): value is string | number | boolean {
  if (typeof value === 'boolean' || typeof value === 'number') return true;
  if (typeof value === 'string') return value.trim().length > 0;
  return false;
}


function getDefaultValueByType(
  type: SearchFieldType,
): string | number | boolean {
  switch (type) {
    case 'number':
      return 0;
    case 'boolean':
      return true;
    default:
      return '';
  }
}

function coercePrimitive(
  value: string | number | boolean | undefined,
  type: SearchFieldType,
): string | number | boolean | undefined {
  if (value === undefined) return undefined;
  if (type === 'number') {
    const asNumber = Number(value);
    return Number.isFinite(asNumber) ? asNumber : undefined;
  }
  if (type === 'boolean') {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    const normalized = value.trim().toLowerCase();
    if (['true', 'yes', '1', 'fully evolved'].includes(normalized)) return true;
    if (['false', 'no', '0', 'unevolved'].includes(normalized)) return false;
    return undefined;
  }
  return String(value);
}
