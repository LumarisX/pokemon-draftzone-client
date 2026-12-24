import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  LOCALE_ID,
  OnInit,
  output,
  signal,
  Type as AngularType,
  untracked,
  viewChild,
} from '@angular/core';
import { formatDate, NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { Router, RouterModule } from '@angular/router';
import { LEAGUE_ZONE_PATH, TIER_LIST_PATH } from '@pdz/core/route-paths';
import { TierListCopyService } from '../tier-list-owner/tier-list-copy.service';
import { TierListSaveButtonComponent } from '../tier-list-save/tier-list-save-button.component';
import { TierListSaveService } from '../tier-list-save/tier-list-save.service';
import { ApiError, toApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { AuthService } from '@pdz/core/services/auth0.service';
import { RoleService } from '@pdz/core/services/role.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import {
  StartTournamentData,
  StartTournamentDialogComponent,
} from '../start-tournament-dialog/start-tournament-dialog.component';
import { ExportList, TierListExportService } from '../tier-list-export.service';
import { plannerLink, tierListBase } from '../tier-list-links';
import {
  ShareDialogData,
  ShareDialogResult,
  TierListShareComponent,
} from '../tier-list-share/tier-list-share.component';
import { injectIsOrganizer } from '@pdz/features/league-zone/organizer-access';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { Type, TYPES } from '@pdz/shared/data';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import {
  PokemonDialogComponent,
  PokemonDialogData,
} from '@pdz/shared/dialogs/pokemon-dialog/pokemon-dialog.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { first } from 'rxjs/operators';
import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { TierListEditGate } from '../tier-list-edit-gate.service';
import {
  canEditTierList,
  LeagueTier,
  TierListMeta,
  TierPokemon,
} from '../tier-list.model';
import {
  DraftedPick,
  DraftedPools,
  TierListService,
  TierListView,
} from '../tier-list.service';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { SpriteState } from '@pdz/shared/images/sprite/sprite.component';
import {
  BANNED_LABEL,
  filterBySearch,
  makeWarningString,
  SORT_MAP,
  SORT_OPTIONS,
  sortedStat,
  SortOption,
} from './tier-list.utils';

const PHONE_QUERY = '(max-width: 767.98px)';

type ViewTier = LeagueTier & { banned?: boolean };

export interface PickCandidate {
  id: string;
  name: string;
  types: Type[];
  tier: string;
  cost?: number;
  teraCost?: number;
  unavailable: boolean;
}

export interface TierListPlan {
  key: string;
  team: readonly string[];
  maxCost: number | null;
}

export interface TierPickPanel {
  label: string;
  component: AngularType<unknown>;
}

@Component({
  selector: 'pdz-tier-list',
  host: {
    '[class.is-phone]': 'phone()',
    '[class.has-short-toolbar]': 'shortToolbar()',
  },
  templateUrl: './tier-list.component.html',
  imports: [
    RouterModule,
    FormsModule,
    ChoiceDirective,
    CheckComponent,
    TooltipDirective,
    ReactiveFormsModule,
    SkeletonLayoutComponent,
    SpriteComponent,
    IconComponent,
    PokemonTypeComponent,
    PokemonComponent,
    ButtonComponent,
    FieldComponent,
    InputDirective,
    SelectComponent,
    SelectOptionComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    NgTemplateOutlet,
    PageComponent,
    PageHeaderComponent,
    ChipComponent,
    EmptyStateComponent,
    TierListSaveButtonComponent,
  ],
  styleUrls: ['./tier-list.component.scss'],
})
export class TierListComponent implements OnInit {
  private tierListService = inject(TierListService);
  private eventStream = inject(EventStreamService);
  private dialogs = inject(DialogService);
  private destroyRef = inject(DestroyRef);

  readonly header = input<string>();
  readonly showHeader = input(true, { transform: booleanAttribute });
  protected readonly isOrganizer = injectIsOrganizer();

  private readonly phoneQuery = window.matchMedia?.(PHONE_QUERY);
  private readonly narrow = signal(this.phoneQuery?.matches ?? false);
  protected readonly phone = computed(() => this.showHeader() && this.narrow());
  protected readonly shortToolbar = computed(
    () => this.phone() || (!!this.plan() && this.narrow()),
  );

  readonly view = input<TierListView | null>(null);
  readonly plan = input<TierListPlan | null>(null);
  readonly pokemonAdded = output<{ id: string; name: string }>();
  private readonly planTeam = computed(() => new Set(this.plan()?.team));
  private startedPlan: string | null = null;

  localDrafted = input<DraftedPick[]>([]);
  drafted = signal<DraftedPools['pools']>({});
  private sharedPools = new Set<string>();
  private coachedTeamIds = new Set<string>();
  tiers = signal<LeagueTier[] | undefined>(undefined);
  banned = signal<TierPokemon[]>([]);
  listBans = signal<string[]>([]);
  ruleset = signal<string | undefined>(undefined);
  format = signal<string | undefined>(undefined);
  meta = signal<TierListMeta | null>(null);
  loadError = signal<'missing' | 'error' | 'none' | null>(null);
  tierListName = signal<string>('Tier List');
  forking = signal(false);
  exporting = signal(false);

  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly exporter = inject(TierListExportService);
  private readonly rulesets = inject(RulesetLabels);
  private readonly copier = inject(TierListCopyService);
  protected readonly saves = inject(TierListSaveService);
  private readonly gate = inject(TierListEditGate);
  private readonly league = inject(LeagueZoneService);
  protected readonly isAdmin = toSignal(inject(RoleService).isAdmin$, {
    initialValue: false,
  });
  protected readonly isAuthenticated = toSignal(
    inject(AuthService).isAuthenticated$,
    { initialValue: false },
  );
  protected readonly inTournament = !!this.league.tournamentSlug();
  protected readonly tierListPath = TIER_LIST_PATH;
  protected readonly leagueZonePath = LEAGUE_ZONE_PATH;
  protected readonly links = computed(() => {
    const base = tierListBase(
      this.league,
      this.meta()?.slug ?? this.tierListService.tierListId(),
    );
    return {
      edit: [...base, 'edit'],
      history: [...base, 'history'],
      compare: [...base, 'compare'],
      list: ['/', TIER_LIST_PATH, this.meta()?.slug ?? ''],
    };
  });
  protected readonly planner = computed(() => {
    const slug = this.meta()?.slug;
    return slug ? plannerLink(this.league, slug) : null;
  });
  private readonly mayChange = computed(() => {
    const tournament = this.meta()?.tournament;
    return !tournament || (this.isOrganizer() && !tournament.completed);
  });
  protected readonly canEdit = computed(
    () => this.mayChange() && canEditTierList(this.meta()?.access),
  );
  protected readonly needsCopy = computed(
    () => !!this.meta()?.tournament && this.mayChange() && !this.canEdit(),
  );
  protected readonly canSeeList = computed(() => {
    const access = this.meta()?.access;
    return !!access && access !== 'none';
  });
  protected readonly canShare = computed(() => {
    const meta = this.meta();
    return !!meta && !meta.tournament && meta.access === 'manage';
  });
  protected readonly canSave = computed(
    () =>
      !this.inTournament &&
      this.isAuthenticated() &&
      this.meta()?.access === 'view',
  );
  private readonly locale = inject(LOCALE_ID);

  protected readonly headerDetail = computed(() => {
    const meta = this.meta();
    const parts: string[] = [];
    if (meta?.authorName && !meta.tournament) parts.push(`by ${meta.authorName}`);
    if (this.format()) parts.push(this.format()!);
    const ruleset = this.rulesets.label(this.ruleset());
    if (ruleset) parts.push(ruleset);
    if (meta?.version) parts.push(`version ${meta.version}`);
    if (meta?.useCount && !meta.tournament)
      parts.push(`used in ${meta.useCount} ${meta.useCount === 1 ? 'tournament' : 'tournaments'}`);
    if (meta?.updatedAt && !meta.tournament)
      parts.push(`updated ${formatDate(meta.updatedAt, 'mediumDate', this.locale)}`);
    return parts.join(' · ');
  });

  private exportList(): ExportList {
    const tiers = this.tiers() ?? [];
    return {
      name: this.tierListName(),
      format: this.format(),
      ruleset: this.rulesets.label(this.ruleset()),
      tiers: tiers.map((tier) => ({
        name: tier.name,
        cost: tier.cost,
        pokemon: tier.pokemon.map(({ id, name }) => ({ id, name })),
      })),
      banned: this.banned().map(({ id, name }) => ({ id, name })),
    };
  }

  protected exportCsv(): void {
    this.exporter.downloadCsv(this.exportList());
  }

  protected exportJson(): void {
    this.tierListService.exportJson().subscribe({
      next: (data) => this.exporter.downloadJson(data, this.tierListName()),
      error: (err) =>
        this.toasts.error(apiErrorMessage(err, 'Could not export the tier list.')),
    });
  }

  protected async exportImage(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.exporter.downloadImage(this.exportList());
    } catch {
      this.toasts.error('Could not draw the tier list image.');
    } finally {
      this.exporting.set(false);
    }
  }

  protected async fork(): Promise<void> {
    const slug = this.meta()?.slug;
    if (!slug || this.forking()) return;
    this.forking.set(true);
    const copied = await this.copier.copy({ slug, name: this.tierListName() });
    this.forking.set(false);
    if (copied) this.router.navigate(['/', TIER_LIST_PATH, copied.slug, 'edit']);
  }

  protected async copyForTournament(): Promise<void> {
    if (this.forking()) return;
    this.forking.set(true);
    const copied = await this.gate.copyForTournament();
    this.forking.set(false);
    if (copied) this.router.navigate(this.links().edit);
  }

  protected startTournament(): void {
    const slug = this.meta()?.slug;
    if (!slug) return;
    this.dialogs.open<StartTournamentDialogComponent, void, StartTournamentData>(
      StartTournamentDialogComponent,
      {
        heading: 'Start a Tournament',
        subheading: 'Pick the league to host it in.',
        size: 'sm',
        data: { slug, name: this.tierListName() },
      },
    );
  }

  protected async share(): Promise<void> {
    const meta = this.meta();
    if (!meta) return;
    const result = await this.dialogs.open<
      TierListShareComponent,
      ShareDialogResult,
      ShareDialogData
    >(TierListShareComponent, {
      heading: 'Share',
      subheading: this.tierListName(),
      size: 'md',
      data: {
        slug: meta.slug,
        visibility: meta.visibility,
        editableBy: meta.editableBy,
        inTournament: !!meta.tournament || meta.usedBy.length > 0,
      },
    }).closed;
    if (!result) return;
    this.meta.set({
      ...meta,
      ...result,
      official: result.visibility === 'public' && meta.official,
    });
  }

  protected toggleFeatured(): void {
    const meta = this.meta();
    if (!meta) return;
    this.tierListService.setFeatured(meta.slug, !meta.featured).subscribe({
      next: ({ featured }) => this.meta.set({ ...meta, featured }),
      error: (err) => this.toasts.error(apiErrorMessage(err, 'Could not change that.')),
    });
  }

  protected toggleOfficial(): void {
    const meta = this.meta();
    if (!meta) return;
    this.tierListService.setOfficial(meta.slug, !meta.official).subscribe({
      next: ({ official }) => this.meta.set({ ...meta, official }),
      error: (err) => this.toasts.error(apiErrorMessage(err, 'Could not change that.')),
    });
  }
  sortBy = signal<SortOption>('BST');
  selectedPool = signal<string | undefined>(undefined);
  searchText = signal<string>('');
  selectedTypes = signal<Type[]>([]);
  filteredTypes = signal<Type[]>([...TYPES]);

  expandedTierName = signal<string | null>(null);

  private tiersContainer = viewChild<ElementRef<HTMLElement>>('tiersContainer');

  readonly SortOptions = SORT_OPTIONS;
  readonly types = TYPES;

  readonly compact = signal(false);

  readonly sortedTiers = computed((): ViewTier[] | null => {
    const sortBy = this.sortBy();
    const tiers = this.tiers();
    if (!tiers) return null;

    const banned = this.banned();
    const all: ViewTier[] = banned.length
      ? [{ name: BANNED_LABEL, pokemon: banned, banned: true }, ...tiers]
      : tiers;
    return all.map((tier) => ({
      ...tier,
      pokemon: [...tier.pokemon].sort(SORT_MAP[sortBy]),
    }));
  });

  readonly displayedTiers = computed(() => {
    const tiers = this.sortedTiers();
    if (!tiers) return null;

    const expanded = this.expandedTierName();
    if (!expanded) return tiers;
    return tiers.filter((tier) => tier.name === expanded);
  });

  readonly draftedBy = computed(() => {
    const selectedPool = this.selectedPool();
    const server = selectedPool ? (this.drafted()[selectedPool] ?? []) : [];
    return new Map(
      [...server, ...this.localDrafted()].map((pick) => [pick.pokemonId, pick]),
    );
  });

  private readonly filterMenu = viewChild<MenuComponent>('filterMenu');

  readonly hiddenTypeCount = computed(
    () => this.types.length - this.filteredTypes().length,
  );

  protected readonly filtering = computed(
    () => this.hiddenTypeCount() > 0 || !this.showDrafted(),
  );

  get poolNames() {
    return Object.keys(this.drafted());
  }

  typeInFilter = (pokemon: TierPokemon) =>
    filterBySearch(pokemon, this.filteredTypes(), this.searchText());

  makeWarningString = makeWarningString;

  private spriteCache = new WeakMap<
    TierPokemon,
    { formes: TierPokemon['formes']; ref: TierPokemon }
  >();

  spriteFor(pokemon: TierPokemon): TierPokemon {
    if (!pokemon.formes?.length) return pokemon;
    const cached = this.spriteCache.get(pokemon);
    if (cached && cached.formes === pokemon.formes) return cached.ref;
    const ref = { ...pokemon, draftFormes: pokemon.formes };
    this.spriteCache.set(pokemon, { formes: pokemon.formes, ref });
    return ref;
  }

  constructor() {
    effect(() => {
      if (!this.filterMenu()?.isOpen()) return;
      this.selectedTypes.set([...untracked(this.filteredTypes)]);
    });
    effect(() => {
      const view = this.view();
      if (view) untracked(() => this.show(view));
    });
    afterRenderEffect(() => {
      const plan = this.plan();
      if (plan && this.tiersContainer()) this.startAtAffordable(plan);
    });
    afterRenderEffect(() => {
      this.searchText();
      this.filteredTypes();
      this.snapToVisibleResult();
    });
  }

  private startAtAffordable(plan: TierListPlan): void {
    if (this.startedPlan === plan.key) return;
    this.startedPlan = plan.key;
    const container = this.tiersContainer()?.nativeElement;
    const index = untracked(this.displayedTiers)?.findIndex(
      (tier) => !this.isBanTier(tier) && !this.isOverBudget(tier),
    );
    const tier = container?.querySelectorAll<HTMLElement>('.tier')[index ?? -1];
    if (!container || !tier) return;
    container.scrollLeft +=
      tier.getBoundingClientRect().left -
      container.getBoundingClientRect().left;
  }

  isOverBudget(tier: ViewTier): boolean {
    const max = this.plan()?.maxCost;
    return max != null && tier.cost != null && tier.cost > max;
  }

  isOnPlan(pokemon: TierPokemon): boolean {
    return this.planTeam().has(pokemon.id);
  }

  canAdd(pokemon: TierPokemon, tier: ViewTier): boolean {
    return (
      !!this.plan() &&
      !this.isBanTier(tier) &&
      !pokemon.draftBanned &&
      !this.isOnPlan(pokemon) &&
      !this.isOverBudget(tier)
    );
  }

  addLabel(pokemon: TierPokemon): string {
    const owner = this.draftPick(pokemon)?.teamName;
    return owner
      ? `Add ${pokemon.name} as a trade from ${owner}`
      : `Add ${pokemon.name} to team`;
  }

  private snapToVisibleResult(): void {
    const container = this.tiersContainer()?.nativeElement;
    if (!container) return;

    const tiersWithResults = Array.from(
      container.querySelectorAll<HTMLElement>('.tier'),
    ).filter((tier) => tier.querySelector('.pokemon-entry'));
    if (tiersWithResults.length === 0) return;

    const containerRect = container.getBoundingClientRect();
    const inView = tiersWithResults.some((tier) => {
      const rect = tier.getBoundingClientRect();
      return rect.left < containerRect.right && rect.right > containerRect.left;
    });
    if (inView) return;

    let nearest = tiersWithResults[0];
    let bestDistance = Infinity;
    for (const tier of tiersWithResults) {
      const rect = tier.getBoundingClientRect();
      const distance =
        rect.left >= containerRect.right
          ? rect.left - containerRect.right
          : containerRect.left - rect.right;
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = tier;
      }
    }
    nearest.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }

  ngOnInit(): void {
    const onNarrowChange = (event: MediaQueryListEvent) =>
      this.narrow.set(event.matches);
    this.phoneQuery?.addEventListener('change', onNarrowChange);
    this.destroyRef.onDestroy(() =>
      this.phoneQuery?.removeEventListener('change', onNarrowChange),
    );
    if (this.view()) return;
    this.loadTierList();
    this.subscribeToLiveUpdates();
  }

  private show(data: TierListView): void {
    this.tiers.set(data.tierList);
    this.banned.set(data.banned ?? []);
    this.listBans.set([
      ...(data.bannedMoves ?? []),
      ...(data.bannedAbilities ?? []),
    ]);
    this.ruleset.set(data.ruleset);
    this.format.set(data.format);
    this.meta.set(data.meta ?? null);
    if (data.name) this.tierListName.set(data.name);
  }

  protected loadTierList(): void {
    this.loadError.set(null);
    this.tierListService
      .getTierList()
      .pipe(first())
      .subscribe({
        next: (data) => this.show(data),
        error: (err) => {
          const status = toApiError(err)?.status;
          this.loadError.set(
            status === 404 ? 'missing' : err instanceof ApiError ? 'error' : 'none',
          );
        },
      });

    this.loadDrafted(true);
  }

  private loadDrafted(selectPool: boolean): void {
    this.tierListService
      .getDraftedByPool()
      .pipe(first())
      .subscribe({
        next: ({ pools, selected, sharedPools, coachedTeamIds }) => {
          this.drafted.set(pools);
          this.sharedPools = new Set(sharedPools);
          this.coachedTeamIds = new Set(coachedTeamIds);
          if (selectPool && selected) this.selectedPool.set(selected);
        },
        error: () => this.toasts.error('Could not load drafted Pokémon.'),
      });
  }

  private subscribeToLiveUpdates(): void {
    this.eventStream
      .reconnected()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDrafted(false));

    this.eventStream
      .on<{
        pick: {
          pool: string;
          pokemon?: League.LeaguePokemon;
          team: { id: string; name: string };
        };
        team: {
          id: string;
          name: string;
          draft: League.LeaguePokemon[];
        };
        canDraftTeams: string[];
      }>('league.draft.added')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        const pokemon = data.pick.pokemon;
        if (!pokemon) return;
        const pool = data.pick.pool;
        if (
          this.sharedPools.has(pool) &&
          !this.coachedTeamIds.has(data.pick.team.id)
        )
          return;

        const currentDrafted = this.drafted();
        const team = data.pick.team;
        const teamLogo = Object.values(currentDrafted)
          .flat()
          .find((pick) => pick.teamId === team.id)?.teamLogo;
        this.drafted.set({
          ...currentDrafted,
          [pool]: [
            ...(currentDrafted[pool] ?? []),
            {
              pokemonId: pokemon.id,
              teamId: team.id,
              teamName: team.name,
              teamLogo,
            },
          ],
        });
      });
  }

  updateFilter(selected: boolean, index?: number): void {
    if (index === undefined) {
      if (selected) {
        this.selectedTypes.set([...this.types]);
      } else {
        this.selectedTypes.set([]);
      }
      return;
    }
    if (selected) {
      this.selectedTypes.update((types) => [...types, this.types[index]]);
    } else {
      this.selectedTypes.update((types) =>
        types.filter((type) => type !== this.types[index]),
      );
    }
  }

  applyFilter(): void {
    this.filteredTypes.set([...this.selectedTypes()]);
    this.filterMenu()?.close();
  }

  readonly pickPanel = input<TierPickPanel | null>(null);
  private readonly injector = inject(Injector);

  readonly showDrafted = signal(true);

  openPokemonDetails(pokemon: TierPokemon, tier: ViewTier): void {
    const displayedTiers = this.displayedTiers();
    if (!displayedTiers) return;

    const flatList: { pokemon: TierPokemon; tier: ViewTier }[] = [];
    for (const t of displayedTiers) {
      for (const p of this.getVisiblePokemon(t)) {
        flatList.push({ pokemon: p, tier: t });
      }
    }

    const dataList = flatList.map(({ pokemon: p, tier: t }) =>
      this.buildPokemonDialogData(p, t),
    );
    dataList.forEach((d, i) => {
      if (i > 0) d.prev = dataList[i - 1];
      if (i < dataList.length - 1) d.next = dataList[i + 1];
    });

    const idx = flatList.findIndex((item) => item.pokemon.id === pokemon.id);
    const dialogData =
      idx >= 0 ? dataList[idx] : this.buildPokemonDialogData(pokemon, tier);

    this.dialogs.open<PokemonDialogComponent, unknown, PokemonDialogData>(
      PokemonDialogComponent,
      { size: 'md', data: dialogData },
    );
  }

  private buildPokemonDialogData(
    pokemon: TierPokemon,
    tier: ViewTier,
  ): PokemonDialogData {
    const isDrafted = this.isPokemonDrafted(pokemon) || this.isBanTier(tier);
    const pickPanel = this.pickPanel();
    const candidate: PickCandidate = {
      id: pokemon.id,
      name: pokemon.name,
      types: pokemon.types,
      tier: tier.name,
      cost: tier.cost,
      teraCost: pokemon.addons?.[0]?.cost,
      unavailable: isDrafted,
    };
    return {
      panel:
        pickPanel && !this.isBanTier(tier)
          ? {
              label: pickPanel.label,
              component: pickPanel.component,
              inputs: { candidate },
              injector: this.injector,
            }
          : undefined,
      pokemon: {
        id: pokemon.id,
        name: pokemon.name,
        types: pokemon.types,
        abilities: pokemon.abilities,
        stats: pokemon.stats,
        bst: pokemon.bst,
        scores: pokemon.scores,
        banned: pokemon.banned,
        addons: pokemon.addons,
      },
      tier: { name: tier.name, cost: tier.cost },
      isDrafted,
      rulesetId: this.ruleset(),
    };
  }

  sortedStatOf(pokemon: TierPokemon): { label: string; value: string } | null {
    return sortedStat(this.sortBy(), pokemon);
  }

  getVisiblePokemon(tier: ViewTier): TierPokemon[] {
    return tier.pokemon.filter(
      (p) =>
        this.typeInFilter(p) &&
        (this.showDrafted() || !this.isPokemonDrafted(p)),
    );
  }

  isPokemonDrafted(pokemon: Pokemon): boolean {
    return this.draftedBy().has(pokemon.id);
  }

  draftPick(pokemon: Pokemon): DraftedPick | undefined {
    return this.draftedBy().get(pokemon.id);
  }

  spriteState(pokemon: Pokemon): SpriteState | null {
    return this.isPokemonDrafted(pokemon) ? 'taken' : null;
  }

  takenLogo(pokemon: Pokemon): string | undefined {
    return getTeamLogoSrc(this.draftPick(pokemon)?.teamLogo);
  }

  isBanTier(tier: ViewTier): boolean {
    return !!tier.banned;
  }

  isTierExpanded(tier: ViewTier): boolean {
    return this.expandedTierName() === tier.name;
  }

  toggleTierExpanded(tier: ViewTier): void {
    this.expandedTierName.update((name) =>
      name === tier.name ? null : tier.name,
    );
  }
}
