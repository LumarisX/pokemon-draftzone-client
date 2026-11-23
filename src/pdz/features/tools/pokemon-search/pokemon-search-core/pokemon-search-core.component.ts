import { Location } from '@angular/common';
import {
  booleanAttribute,
  Component,
  computed,
  effect,
  EventEmitter,
  inject,
  input,
  OnDestroy,
  OnInit,
  Output,
  untracked,
} from '@angular/core';
import { FitPokemon, FitPreset, rankByFit } from '../recommend/rank-by-fit';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  DataService,
  PokemonFullData,
  PokemonSearchMoveData,
} from '@pdz/core/services/data.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  displayScore,
  formatScore,
  SCORES,
  StatScores,
  StatsTable,
} from '@pdz/shared/data';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { scoreColor } from '@pdz/core/utils/styling';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import {
  PokemonDialogComponent,
  PokemonDialogData,
} from '@pdz/shared/dialogs/pokemon-dialog/pokemon-dialog.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { FilterDrawerComponent } from '../filter-drawer/filter-drawer.component';
import {
  DraftFilter,
  FIELD_CATEGORIES,
  FIELD_DEFINITIONS,
  FieldDefinition,
  LegacySearchPokemonRequest,
  OPERATOR_MAP,
  SearchField,
  SearchFieldType,
  SearchFilter,
  SearchLogicalMode,
  SearchOperator,
  SearchPokemonRequest,
} from '../pokemon-search.types';
import { SaveSearchesServices } from '../save-searches.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { DEFAULT_RULESET } from '@pdz/core/rulesets';
import { apiErrorMessage } from '@pdz/core/services/api.service';

export type SearchPoolEntry = {
  tier: string;
  cost: number | null;
  scores?: StatScores;
};

export type SearchOwner = { teamName: string; teamLogo?: string };

type SortFieldOption = {
  value: string;
  label: string;
  defaultDir: 'asc' | 'desc';
};

export type SearchBudget = { left: number; requiredLeft: number };

const FIT_SORT: SortFieldOption = {
  value: 'fit',
  label: 'Best Fit',
  defaultDir: 'desc',
};

const COST_SORT: SortFieldOption = {
  value: 'cost',
  label: 'Cost',
  defaultDir: 'desc',
};

@Component({
  selector: 'pdz-pokemon-search-core',
  imports: [
    TooltipDirective,
    FormsModule,
    SpriteComponent,
    IconComponent,
    PokemonTypeComponent,
    FilterDrawerComponent,
    RulesetSelectComponent,
    ButtonComponent,
    SelectComponent,
    SelectOptionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    CardComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    ChipComponent,
    FieldComponent,
    InputDirective,
    EmptyStateComponent,
  ],
  templateUrl: './pokemon-search-core.component.html',
  styleUrl: './pokemon-search-core.component.scss',
})
export class PokemonSearchCoreComponent implements OnInit, OnDestroy {
  private dialogs = inject(DialogService);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private dataService = inject(DataService);
  private bookmarkService = inject(SaveSearchesServices);

  private destroy$ = new Subject<void>();
  private unlistenUrl?: () => void;
  private lastAppliedQuerySignature = '';

  readonly fields = FIELD_DEFINITIONS;
  readonly operatorMap = OPERATOR_MAP;

  readonly rulesetId = input<string>();
  readonly embedded = input(false, { transform: booleanAttribute });
  readonly selectable = input(false, { transform: booleanAttribute });
  readonly takenIds = input<readonly string[]>([]);
  readonly pool = input<ReadonlyMap<string, SearchPoolEntry> | null>(null);
  readonly owners = input<ReadonlyMap<string, SearchOwner> | null>(null);
  readonly team = input<readonly string[] | null>(null);
  readonly budget = input<SearchBudget | null>(null);

  @Output() pokemonSelected = new EventEmitter<{ id: string; name: string }>();

  private readonly takenIdSet = computed(() => new Set(this.takenIds()));

  readonly hasCosts = computed(() => {
    const pool = this.pool();
    if (!pool) return false;
    for (const entry of pool.values()) if (entry.cost !== null) return true;
    return false;
  });

  readonly canFit = computed(() => this.embedded() && this.team() !== null);

  readonly sortOptions = computed(() => [
    ...(this.canFit() ? [FIT_SORT] : []),
    ...(this.hasCosts() ? [COST_SORT] : []),
    ...this.sortFieldOptions,
  ]);

  readonly fitPresets: { value: FitPreset; label: string }[] = [
    { value: 'balanced', label: 'Balanced' },
    { value: 'offense', label: 'Offense' },
    { value: 'bulk', label: 'Bulk' },
    { value: 'speed', label: 'Speed' },
  ];
  fitPreset: FitPreset = 'balanced';
  private fullList: PokemonFullData[] = [];

  availability: 'all' | 'available' = 'all';

  copyLinkSuccess = false;
  isBookmarked = false;

  selectedFormat = 'Singles';
  selectedRuleset = DEFAULT_RULESET;
  searchMode: 'quick' | 'advanced' = 'quick';
  quickName = '';
  mode: SearchLogicalMode = 'and';
  filters: SearchFilter[] = [];
  activeFilterCriteria: SearchFilter[] = [];
  isLoading = false;
  errorMessage = '';

  drawerOpen = false;
  editingFilterIndex: number | null = null;
  draftFilter: DraftFilter | null = null;

  readonly sortFieldOptions: SortFieldOption[] = [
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

  readonly scoreList = SCORES;
  readonly scoreColor = scoreColor;
  readonly formatScore = formatScore;

  readonly statList: { key: keyof StatsTable; label: string }[] = [
    { key: 'hp', label: 'HP' },
    { key: 'atk', label: 'Atk' },
    { key: 'def', label: 'Def' },
    { key: 'spa', label: 'SpA' },
    { key: 'spd', label: 'SpD' },
    { key: 'spe', label: 'Spe' },
  ];

  private readonly baseStatValue = 80;
  private readonly maxStatLevel = 7;

  results: PokemonFullData[] = [];
  private allResults: PokemonFullData[] = [];
  viewMode: 'grid' | 'list' = 'grid';
  sortField = 'num';
  sortDir: 'asc' | 'desc' = 'asc';

  get fieldCategories() {
    return FIELD_CATEGORIES;
  }

  get hasResults(): boolean {
    return this.results.length > 0;
  }

  constructor() {
    effect(() => {
      const rulesetId = this.rulesetId();
      if (!rulesetId || rulesetId === this.selectedRuleset) return;
      this.selectedRuleset = rulesetId;
      if (this.activeFilterCriteria.length) this.search();
      else if (this.isFitting) untracked(() => this.showRecommendations());
    });

    effect(() => {
      this.pool();
      this.owners();
      if (this.activeFilterCriteria.length) this.search();
      else if (this.isFitting) untracked(() => this.showRecommendations());
    });

    effect(() => {
      this.team();
      this.budget();
      if (this.isFitting) untracked(() => this.applySort());
    });
  }

  ngOnInit(): void {
    const rulesetId = this.rulesetId();
    if (rulesetId) this.selectedRuleset = rulesetId;

    if (this.embedded()) {
      if (this.canFit()) {
        this.sortField = FIT_SORT.value;
        this.sortDir = FIT_SORT.defaultDir;
        this.showRecommendations();
      }
      return;
    }

    this.checkIfBookmarked();
    this.unlistenUrl = this.location.onUrlChange(() =>
      this.checkIfBookmarked(),
    );
    this.bookmarkService.changed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.checkIfBookmarked());

    this.route.queryParams.subscribe((params) => {
      if (params['format']) this.selectedFormat = params['format'];
      if (!this.rulesetId() && params['ruleset'])
        this.selectedRuleset = params['ruleset'];

      const urlSearchMode = params['searchMode'];

      if (urlSearchMode === 'quick') {
        const q = (params['q'] ?? '').trim();
        if (!q) return;
        const sig = `quick:${q}`;
        if (sig === this.lastAppliedQuerySignature) return;
        this.lastAppliedQuerySignature = sig;
        this.searchMode = 'quick';
        this.quickName = q;
        this.quickSearch();
        return;
      }

      const incomingQuery = params['query'];
      if (!incomingQuery) return;

      const parsed = this.parseIncomingQuery(incomingQuery);
      if (!parsed) return;

      const parsedSignature = JSON.stringify(parsed);
      if (parsedSignature === this.lastAppliedQuerySignature) return;

      this.lastAppliedQuerySignature = parsedSignature;
      this.searchMode = 'advanced';
      this.applyRequest(parsed);
      this.search();
    });
  }

  ngOnDestroy(): void {
    this.unlistenUrl?.();
    this.destroy$.next();
    this.destroy$.complete();
  }

  statColor(statValue: number): string {
    const diff = statValue - this.baseStatValue;
    if (Math.abs(diff) <= 7) return 'var(--pdz-color-scale-neutral)';
    const sign = diff > 0 ? 'positive' : 'negative';
    const level = Math.min(
      Math.floor((Math.abs(diff) - 8) / 15) + 1,
      this.maxStatLevel,
    );
    return `var(--pdz-color-scale-${sign}-${level})`;
  }

  bstColor(bstValue: number): string {
    const diff = bstValue - this.baseStatValue * 6;
    if (diff > -25 && diff <= 0) return 'var(--pdz-color-neutral)';
    const sign = diff > 0 ? 'positive' : 'negative';
    const level =
      diff > 0
        ? Math.floor(diff / 25) + 1
        : Math.floor((Math.abs(diff) - 1) / 25) + 1;
    return `var(--pdz-color-scale-${sign}-${Math.min(level, this.maxStatLevel)})`;
  }

  copyLink(): void {
    navigator.clipboard.writeText(window.location.href).then(() => {
      this.copyLinkSuccess = true;
      setTimeout(() => (this.copyLinkSuccess = false), 2000);
    });
  }

  toggleBookmark(): void {
    const key = SaveSearchesServices.getSearchKey();
    if (!key) return;
    this.isBookmarked = this.bookmarkService.toggle(key, window.location.href);
  }

  private checkIfBookmarked(): void {
    this.isBookmarked = this.bookmarkService.isBookmarked(
      SaveSearchesServices.getSearchKey(),
    );
  }

  fieldsInCategory(category: string): FieldDefinition[] {
    return this.fields.filter((f) => (f.category ?? 'Other') === category);
  }

  quickSearch(): void {
    const value = this.quickName.trim();
    if (!value) {
      this.errorMessage = 'Search value can not be empty.';
      return;
    }

    this.mode = 'or';
    this.filters = [
      { field: 'name', operator: 'contains', value },
      { field: 'types', operator: 'contains', value },
      { field: 'abilities', operator: 'contains', value },
      { field: 'learns', operator: 'contains', value },
    ];

    this.search();
  }

  onRulesetChange(): void {
    if (this.activeFilterCriteria.length > 0) {
      this.search();
    }
  }

  setMode(mode: SearchLogicalMode): void {
    this.mode = mode;
    if (this.filters.length) {
      this.search();
    }
  }

  setSearchMode(mode: 'quick' | 'advanced'): void {
    this.searchMode = mode;
    this.errorMessage = '';
  }

  removeFilter(index: number): void {
    if (this.drawerOpen && this.editingFilterIndex === index) {
      this.closeDrawer();
    }
    this.filters.splice(index, 1);
    if (this.filters.length) {
      this.search();
    } else if (this.isFitting) {
      this.activeFilterCriteria = [];
      this.errorMessage = '';
      this.showRecommendations();
    } else {
      this.activeFilterCriteria = [];
      this.allResults = [];
      this.results = [];
      this.errorMessage = '';
      this.updateURLQuery({ mode: this.mode, searches: [] });
    }
  }

  resetFilters(): void {
    this.mode = 'or';
    this.filters = [];
    this.activeFilterCriteria = [];
    this.allResults = [];
    this.results = [];
    this.errorMessage = '';
    this.closeDrawer();
    this.updateURLQuery({ mode: this.mode, searches: [] });
    if (this.isFitting) this.showRecommendations();
  }

  selectFieldForNewFilter(fieldKey: SearchField): void {
    const field = this.getFieldDefinition(fieldKey);
    this.draftFilter = {
      field: field.key,
      operator: field.operators[0],
      value: this.getDefaultValueByType(field.type),
      moveMode: 'and',
      moveFilters: [],
    };
    this.editingFilterIndex = null;
    this.drawerOpen = true;
  }

  openEditDrawer(index: number): void {
    const filter = this.filters[index];
    if (!filter) return;
    this.draftFilter = this.filterToDraft(filter);
    this.editingFilterIndex = index;
    this.drawerOpen = true;
  }

  applyDrawerFilter(committed: SearchFilter): void {
    if (this.editingFilterIndex !== null) {
      this.filters[this.editingFilterIndex] = committed;
    } else {
      this.filters.push(committed);
    }
    this.closeDrawer();
    this.search();
  }

  closeDrawer(): void {
    this.drawerOpen = false;
    this.draftFilter = null;
    this.editingFilterIndex = null;
  }

  getPillLabel(filter: SearchFilter): string {
    const fieldDef = this.getFieldDefinition(filter.field);
    const op = OPERATOR_MAP[filter.operator].symbol;
    return `${fieldDef.label} ${op} ${filter.value}`;
  }

  getPillAriaLabel(filter: SearchFilter, index: number): string {
    return `Filter ${index + 1}: ${this.getPillLabel(filter)}. Press Enter to edit.`;
  }

  openSummary(pokemon: PokemonFullData): void {
    const dataList = this.results.map((p) => this.buildDialogData(p));
    dataList.forEach((d, i) => {
      if (i > 0) d.prev = dataList[i - 1];
      if (i < dataList.length - 1) d.next = dataList[i + 1];
    });

    const idx = this.results.indexOf(pokemon);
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
        scores: this.scoresOf(pokemon),
        moves,
      },
      rulesetId: this.selectedRuleset,
    };
  }

  setViewMode(mode: 'grid' | 'list'): void {
    this.viewMode = mode;
  }

  isTaken(pokemon: PokemonFullData): boolean {
    return this.takenIdSet().has(pokemon.id);
  }

  selectPokemon(pokemon: PokemonFullData): void {
    if (!this.selectable() || this.isTaken(pokemon)) return;
    this.pokemonSelected.emit({ id: pokemon.id, name: pokemon.name });
  }

  scoresOf(pokemon: PokemonFullData): StatScores | undefined {
    return this.pool()?.get(pokemon.id)?.scores ?? pokemon.scores;
  }

  ownerOf(pokemon: PokemonFullData): SearchOwner | null {
    return this.owners()?.get(pokemon.id) ?? null;
  }

  poolLabel(pokemon: PokemonFullData): string | null {
    const entry = this.pool()?.get(pokemon.id);
    if (!entry) return null;
    return entry.cost === null ? entry.tier || null : `${entry.cost} pts`;
  }

  addLabel(pokemon: PokemonFullData): string {
    const owner = this.ownerOf(pokemon);
    return owner
      ? `Trade for ${pokemon.name} from ${owner.teamName}`
      : `Add ${pokemon.name} to your team`;
  }

  setAvailability(value: 'all' | 'available' | null): void {
    if (!value) return;
    this.availability = value;
    this.applySort();
  }

  onSortFieldChange(): void {
    const opt = this.sortOptions().find((o) => o.value === this.sortField);
    if (opt) this.sortDir = opt.defaultDir;
    if (this.isFitting && !this.activeFilterCriteria.length) {
      this.showRecommendations();
      return;
    }
    this.applySort();
  }

  setFitPreset(preset: FitPreset | null): void {
    if (!preset) return;
    this.fitPreset = preset;
    this.applySort();
  }

  get isFitting(): boolean {
    return this.sortField === FIT_SORT.value && this.canFit();
  }

  private showRecommendations(): void {
    this.isLoading = true;
    this.dataService
      .getPokemonList(this.selectedRuleset)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (response) => {
          this.fullList = response;
          if (this.activeFilterCriteria.length) return;
          this.allResults = this.draftable(response);
          this.applySort();
        },
        error: (error) => {
          this.allResults = [];
          this.results = [];
          this.errorMessage = apiErrorMessage(
            error,
            'Could not load recommendations.',
          );
        },
      });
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
      scores: this.scoresOf(pokemon) ?? pokemon.scores,
      stats: pokemon.scoreStats ?? pokemon.baseStats,
      weaks: pokemon.weaks,
      resists: pokemon.resists,
      immunities: pokemon.immunities,
      cost: this.pool()?.get(pokemon.id)?.cost ?? null,
    };
  }

  private fitOrder(shown: PokemonFullData[]): PokemonFullData[] {
    const byId = new Map(this.fullList.map((pokemon) => [pokemon.id, pokemon]));
    const team = (this.team() ?? [])
      .map((id) => byId.get(id))
      .filter((pokemon): pokemon is PokemonFullData => !!pokemon)
      .map((pokemon) => this.toFit(pokemon));
    const pool = this.draftable(this.fullList).map((pokemon) => this.toFit(pokemon));
    const costs = pool
      .map((pokemon) => pokemon.cost)
      .filter((cost): cost is number => cost != null);
    const budget = this.budget();
    const ranked = rankByFit(
      this.draftable(shown).map((pokemon) => this.toFit(pokemon)),
      team,
      this.fitPreset,
      {
        pool,
        budget:
          budget && costs.length
            ? { ...budget, cheapest: Math.min(...costs) }
            : undefined,
      },
    );
    const shownById = new Map(shown.map((pokemon) => [pokemon.id, pokemon]));
    return ranked
      .map((result) => shownById.get(result.pokemon.id))
      .filter((pokemon): pokemon is PokemonFullData => !!pokemon);
  }

  sortedStatLabel(): string | null {
    switch (this.sortField) {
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
        return (
          this.statList.find((stat) => stat.key === this.sortField)?.label ??
          null
        );
    }
  }

  sortValue(pokemon: PokemonFullData): string | number {
    return this.getSortValue(pokemon);
  }

  toggleSortDir(): void {
    this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    this.applySort();
  }

  private applySort(): void {
    const mult = this.sortDir === 'asc' ? 1 : -1;
    const owners = this.owners();
    const shown =
      owners && this.availability === 'available'
        ? this.allResults.filter((pokemon) => !owners.has(pokemon.id))
        : [...this.allResults];
    if (this.isFitting) {
      const ordered = this.fitOrder(shown);
      this.results = this.sortDir === 'asc' ? ordered.reverse() : ordered;
      return;
    }
    this.results = shown.sort((a, b) => {
      const aVal = this.getSortValue(a);
      const bVal = this.getSortValue(b);
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal) * mult;
      }
      return ((aVal as number) - (bVal as number)) * mult;
    });
  }

  private getSortValue(pokemon: PokemonFullData): string | number {
    switch (this.sortField) {
      case 'cost':
        return this.pool()?.get(pokemon.id)?.cost ?? 0;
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
        return this.scoresOf(pokemon)?.[this.sortField] ?? 0;
      case 'gen':
        return pokemon.gen;
      case 'weightkg':
        return pokemon.weightkg;
      default:
        return pokemon.num;
    }
  }

  search(): void {
    const searches = this.getSanitizedFilters();
    if (!searches.length && this.isFitting) {
      this.activeFilterCriteria = [];
      this.errorMessage = '';
      this.showRecommendations();
      return;
    }
    if (!searches.length) {
      this.errorMessage = 'Add at least one valid filter before searching.';
      this.activeFilterCriteria = [];
      this.allResults = [];
      this.results = [];
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;
    this.activeFilterCriteria = searches;

    const query: SearchPokemonRequest = { mode: this.mode, searches };
    this.updateURLQuery(query);

    this.dataService
      .getPokemonList(this.selectedRuleset)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (response) => {
          this.fullList = response;
          this.allResults = this.applyClientFilters(response, query);
          this.applySort();
        },
        error: (error) => {
          this.activeFilterCriteria = searches;
          this.allResults = [];
          this.results = [];
          this.errorMessage = apiErrorMessage(error, 'Search request failed.');
        },
      });
  }

  private updateURLQuery(queryValue: SearchPokemonRequest): void {
    if (this.embedded()) return;
    const currentPath = this.location.path().split('?')[0];
    const queryParts = [
      `format=${encodeURIComponent(this.selectedFormat)}`,
      `ruleset=${encodeURIComponent(this.selectedRuleset)}`,
      `searchMode=${this.searchMode}`,
    ];

    if (this.searchMode === 'quick') {
      queryParts.push(`q=${encodeURIComponent(this.quickName.trim())}`);
    } else if (queryValue.searches.length > 0) {
      queryParts.push(
        `query=${encodeURIComponent(JSON.stringify(queryValue))}`,
      );
    }

    this.location.replaceState(`${currentPath}?${queryParts.join('&')}`);
  }

  private parseIncomingQuery(
    value: string | SearchPokemonRequest,
  ): LegacySearchPokemonRequest | null {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      return JSON.parse(trimmed) as LegacySearchPokemonRequest;
    } catch {
      try {
        return JSON.parse(
          decodeURIComponent(trimmed),
        ) as LegacySearchPokemonRequest;
      } catch {
        return null;
      }
    }
  }

  private applyRequest(request: LegacySearchPokemonRequest): void {
    this.mode = request.mode === 'or' ? 'or' : 'and';
    const nextFilters = request.searches
      .map((search) => this.normalizeFilter(search))
      .filter((search): search is SearchFilter => Boolean(search));
    this.filters = nextFilters.length
      ? nextFilters
      : [this.createDefaultFilter()];
  }

  private normalizeFilter(search: SearchFilter): SearchFilter | null {
    const normalizedField =
      search.field === 'requiredItems' ? 'requiredItem' : search.field;
    const fieldDefinition = this.getFieldDefinition(normalizedField);
    const operator = fieldDefinition.operators.includes(search.operator)
      ? search.operator
      : fieldDefinition.operators[0];
    const coercedValue = this.coercePrimitive(
      search.value,
      fieldDefinition.type,
    );
    return {
      field: fieldDefinition.key,
      operator,
      value: this.hasPrimitiveValue(coercedValue)
        ? coercedValue
        : this.getDefaultValueByType(fieldDefinition.type),
    };
  }

  private getSanitizedFilters(): SearchFilter[] {
    return this.filters
      .filter((f) => this.hasPrimitiveValue(f.value))
      .map((f) => ({ field: f.field, operator: f.operator, value: f.value }));
  }

  private filterToDraft(filter: SearchFilter): DraftFilter {
    return {
      field: filter.field,
      operator: filter.operator,
      value: filter.value,
      moveMode: 'and',
      moveFilters: [],
    };
  }

  private hasPrimitiveValue(
    value: string | number | boolean | undefined,
  ): value is string | number | boolean {
    if (typeof value === 'boolean' || typeof value === 'number') return true;
    if (typeof value === 'string') return value.trim().length > 0;
    return false;
  }

  private createDefaultFilter(): SearchFilter {
    const field = this.fields[0];
    return {
      field: field.key,
      operator: field.operators[0],
      value: this.getDefaultValueByType(field.type),
    };
  }

  private getFieldDefinition(field: SearchField) {
    return this.fields.find((entry) => entry.key === field) ?? this.fields[0];
  }

  private getDefaultValueByType(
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

  private coercePrimitive(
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
      if (['true', 'yes', '1', 'fully evolved'].includes(normalized))
        return true;
      if (['false', 'no', '0', 'unevolved'].includes(normalized)) return false;
      return undefined;
    }
    return String(value);
  }

  private applyClientFilters(
    pokemonList: PokemonFullData[],
    request: SearchPokemonRequest,
  ): PokemonFullData[] {
    if (!request.searches.length) return pokemonList;
    const pool = this.pool();
    return pokemonList.filter(
      (pokemon) =>
        (!pool || pool.has(pokemon.id)) &&
        this.matchesSearches(pokemon, request.searches, request.mode),
    );
  }

  private matchesSearches(
    pokemon: PokemonFullData,
    filters: SearchFilter[],
    mode: SearchLogicalMode,
  ): boolean {
    if (!filters.length) return true;
    if (mode === 'or') {
      return filters.some((filter) =>
        this.matchesSingleFilter(pokemon, filter),
      );
    }
    return filters.every((filter) => this.matchesSingleFilter(pokemon, filter));
  }

  private matchesSingleFilter(
    pokemon: PokemonFullData,
    filter: SearchFilter,
  ): boolean {
    if (filter.value === undefined) return false;
    const fieldType = this.getFieldDefinition(filter.field).type;
    const fieldValue = this.resolvePokemonFieldValue(pokemon, filter.field);
    if (fieldValue === undefined) return false;
    return this.compareFilterValues(
      fieldValue,
      filter.operator,
      filter.value,
      fieldType,
    );
  }

  private resolvePokemonFieldValue(
    pokemon: PokemonFullData,
    field: SearchField,
  ): string | number | boolean | Array<string | number | boolean> | undefined {
    switch (field) {
      case 'id':
        return pokemon.id;
      case 'name':
      case 'fullname':
        return pokemon.name;
      case 'baseSpecies':
        return pokemon.baseSpecies;
      case 'num':
        return pokemon.num;
      case 'gen':
        return pokemon.gen;
      case 'tier':
        return pokemon.tier;
      case 'natDexTier':
        return pokemon.natDexTier;
      case 'doublesTier':
        return pokemon.doublesTier;
      case 'isNonstandard':
        return pokemon.isNonstandard;
      case 'types':
        return pokemon.types;
      case 'abilities':
        return pokemon.abilities;
      case 'eggGroups':
        return pokemon.eggGroups;
      case 'weaks':
        return pokemon.weaks;
      case 'resists':
        return pokemon.resists;
      case 'immunities':
        return pokemon.immunities;
      case 'tags':
        return pokemon.tags;
      case 'weightkg':
        return pokemon.weightkg;
      case 'bst':
        return pokemon.bst;
      case 'power':
      case 'bulk':
      case 'speed':
      case 'overall': {
        const score = this.scoresOf(pokemon)?.[field];
        return score === undefined ? undefined : displayScore(score);
      }
      case 'hp':
        return pokemon.hp;
      case 'atk':
        return pokemon.atk;
      case 'def':
        return pokemon.def;
      case 'spa':
        return pokemon.spa;
      case 'spd':
        return pokemon.spd;
      case 'spe':
        return pokemon.spe;
      case 'nfe':
        return pokemon.nfe;
      case 'evolved':
        return pokemon.evolved;
      case 'isMega':
        return pokemon.isMega;
      case 'isPrimal':
        return pokemon.isPrimal;
      case 'isGigantamax':
        return pokemon.isGigantamax;
      case 'mythical':
        return pokemon.tags.includes('Mythical');
      case 'restrictedLegendary':
        return pokemon.tags.includes('Restricted Legendary');
      case 'subLegendary':
        return pokemon.tags.includes('Sub-Legendary');
      case 'ultraBeast':
        return pokemon.tags.includes('Ultra Beast');
      case 'paradox':
        return pokemon.tags.includes('Paradox');
      case 'prevo':
        return pokemon.prevo;
      case 'evos':
        return pokemon.evos;
      case 'requiredAbility':
        return pokemon.requiredAbility;
      case 'requiredItem':
      case 'requiredItems':
        return pokemon.requiredItem;
      case 'requiredMove':
        return pokemon.requiredMove;
      case 'coverage':
        return pokemon.coverage;
      case 'learns':
        return this.getPokemonMoveNames(pokemon);
      default:
        return undefined;
    }
  }

  private getPokemonMoveNames(pokemon: PokemonFullData): string[] {
    const learns = pokemon.learns;
    if (Array.isArray(learns) && learns.length > 0) {
      if (typeof learns[0] === 'string') {
        return learns as string[];
      }
      return (learns as Array<{ id?: string; name?: string }>)
        .flatMap((move) => [move.id ?? '', move.name ?? ''])
        .filter((value) => value.length > 0);
    }
    return pokemon.coverage;
  }

  private compareFilterValues(
    fieldValue: string | number | boolean | Array<string | number | boolean>,
    operator: SearchOperator,
    filterValue: string | number | boolean,
    fieldType: SearchFieldType,
  ): boolean {
    switch (operator) {
      case 'eq':
        return this.compareEquals(fieldValue, filterValue, fieldType);
      case 'ne':
        return !this.compareEquals(fieldValue, filterValue, fieldType);
      case 'gt':
        return this.compareOrdered(fieldValue, filterValue, fieldType) > 0;
      case 'gte':
        return this.compareOrdered(fieldValue, filterValue, fieldType) >= 0;
      case 'lt':
        return this.compareOrdered(fieldValue, filterValue, fieldType) < 0;
      case 'lte':
        return this.compareOrdered(fieldValue, filterValue, fieldType) <= 0;
      case 'contains':
        return this.compareContains(fieldValue, filterValue, fieldType);
      case 'notContains':
        return !this.compareContains(fieldValue, filterValue, fieldType);
      case 'in':
        return this.compareIn(fieldValue, filterValue, fieldType);
      case 'nin':
        return !this.compareIn(fieldValue, filterValue, fieldType);
      default:
        return false;
    }
  }

  private compareEquals(
    fieldValue: string | number | boolean | Array<string | number | boolean>,
    filterValue: string | number | boolean,
    fieldType: SearchFieldType,
  ): boolean {
    if (Array.isArray(fieldValue)) {
      return fieldValue.some((value) =>
        this.compareScalar(value, filterValue, fieldType),
      );
    }
    return this.compareScalar(fieldValue, filterValue, fieldType);
  }

  private compareOrdered(
    fieldValue: string | number | boolean | Array<string | number | boolean>,
    filterValue: string | number | boolean,
    fieldType: SearchFieldType,
  ): number {
    if (Array.isArray(fieldValue)) return Number.NaN;
    if (fieldType === 'number') {
      const left = Number(fieldValue);
      const right = Number(filterValue);
      if (!Number.isFinite(left) || !Number.isFinite(right)) return Number.NaN;
      return left - right;
    }
    const left = this.normalizeString(String(fieldValue));
    const right = this.normalizeString(String(filterValue));
    return left.localeCompare(right);
  }

  private compareContains(
    fieldValue: string | number | boolean | Array<string | number | boolean>,
    filterValue: string | number | boolean,
    fieldType: SearchFieldType,
  ): boolean {
    if (Array.isArray(fieldValue)) {
      return fieldValue.some((value) =>
        this.compareContains(value, filterValue, fieldType),
      );
    }
    if (fieldType === 'string') {
      return this.normalizeString(String(fieldValue)).includes(
        this.normalizeString(String(filterValue)),
      );
    }
    return this.compareScalar(fieldValue, filterValue, fieldType);
  }

  private compareIn(
    fieldValue: string | number | boolean | Array<string | number | boolean>,
    filterValue: string | number | boolean,
    fieldType: SearchFieldType,
  ): boolean {
    if (Array.isArray(fieldValue)) {
      return fieldValue.some((value) =>
        this.compareScalar(value, filterValue, fieldType),
      );
    }
    return this.compareScalar(fieldValue, filterValue, fieldType);
  }

  private compareScalar(
    left: string | number | boolean,
    right: string | number | boolean,
    fieldType: SearchFieldType,
  ): boolean {
    if (fieldType === 'number') return Number(left) === Number(right);
    if (fieldType === 'boolean') return Boolean(left) === Boolean(right);
    return (
      this.normalizeString(String(left)) === this.normalizeString(String(right))
    );
  }

  private normalizeString(value: string): string {
    return value.trim().toLowerCase();
  }
}
