import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { ensureNumber, ensureString } from '@pdz/core/utils';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import {
  EMPTY,
  Subject,
  Subscription,
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  merge,
  of,
  switchMap,
} from 'rxjs';
import { toApiError } from '@pdz/core/services/api-error';
import {
  PLANNER_PLAN_PARAM,
  PLANNER_TIER_LIST_PARAM,
  PlanRef,
  planParam,
  readPlanParam,
} from '@pdz/features/tier-lists/tier-list-links';
import {
  PickedTierList,
  TierListPickerComponent,
  TierListPickerData,
} from '@pdz/features/tier-lists/tier-list-picker/tier-list-picker.component';
import {
  DraftedPick,
  TierListService,
} from '@pdz/features/tier-lists/tier-list.service';
import {
  TierListComponent,
  TierListPlan,
} from '@pdz/features/tier-lists/tier-list/tier-list.component';
import { maxAffordableCost } from '@pdz/features/tools/pokemon-search/recommend/rank-by-fit';
import { PlannerContext, reservedTiers } from './planner-context';
import {
  PlanListState,
  PlannerPool,
  PlanTierList,
  cheapestCost,
  poolFromTierList,
  readPlanTierList,
} from './planner-pool';
import { TournamentPlannerService } from './tournament-planner.service';
import { DraftPokemon } from '../drafts/draft.model';
import {
  Coverage,
  MoveChart,
  Summary,
  TypeChart,
} from '../drafts/matchup-overview/matchup-interface';
import {
  PokemonSearchCoreComponent,
  SearchBudget,
} from '@pdz/features/tools/pokemon-search/pokemon-search-core/pokemon-search-core.component';
import { PlannerMoveCoverageComponent } from './coverage/move-coverage.component';
import { PlannerTeamCoverageComponent } from './coverage/team-coverage.component';
import { MoveComponent } from './moves/moves.component';
import { lockedFirst } from './planner-lock';
import { PlannerService, PlannerSource } from './planner.service';
import { PlannerSettingsComponent } from './settings/settings.component';
import { PlannerSummaryComponent } from './summary/summary.component';
import { withPoolScores } from './pool-scores';
import { PlannerTeamComponent } from './team/team.component';
import { PlannerTypechartComponent } from './typechart/typechart.component';
import { DEFAULT_RULESET } from '@pdz/core/rulesets';
import { safeStorage } from '@pdz/core/utils/storage';
import { PlannerSyncService } from './planner-sync.service';

interface LSTeamData {
  id: string;
  value: number | null;
  tier: string;
  locked: boolean;
}

export interface LSDraftData {
  format: string;
  ruleset: string;
  draftName: string;
  min: number;
  max: number;
  system: string;
  totalPoints: number;
  team: LSTeamData[];
  baseline?: string[];
  tierList?: PlanTierList;
}

type PlannerView = 'analysis' | 'list' | 'find';
type SaveStatus = {
  icon: string;
  label: string;
  pending: boolean;
  failed?: boolean;
};
type LoadState = 'loading' | 'ready' | 'error' | 'no-tier-list';
type DetailsRequest = {
  team: string[];
  format: string;
  ruleset: string;
  source: PlannerSource | null;
};

const FREE_STORAGE_KEY = 'plannerData';

const MAX_DRAFTS = 9;
const PLANNER_FULL = `The planner holds ${MAX_DRAFTS} plans. Delete one, then try again.`;
const LIST_GONE_STATUSES = [403, 404];
const AUTOSAVE_DEBOUNCE_MS = 800;
const ADD_FEEDBACK_MS = 2500;
const LARGE_SCREEN_QUERY = '(min-width: 1024px)';
const TEXT_TABS_QUERY = '(max-width: 575.98px)';
const DEFAULT_PANEL_RATIO = 0.34;
const MAX_PANEL_RATIO = 0.6;
const MIN_PANEL_WIDTH_REM = 22;
const DEFAULT_PANEL_MAX_WIDTH_REM = 32;

@Component({
  selector: 'pdz-planner',
  templateUrl: './planner.component.html',
  styleUrl: './planner.component.scss',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    FormsModule,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    InputDirective,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    SpriteComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
    MoveComponent,
    PageComponent,
    PlannerMoveCoverageComponent,
    PlannerTeamCoverageComponent,
    PlannerSettingsComponent,
    PlannerSummaryComponent,
    PlannerTeamComponent,
    PlannerTypechartComponent,
    PokemonSearchCoreComponent,
    TierListComponent,
    TooltipDirective,
  ],
})
export class PlannerComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly plannerService = inject(PlannerService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tournamentPlanner = inject(TournamentPlannerService);
  private readonly plannerSync = inject(PlannerSyncService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(DialogService);
  private readonly tierLists = inject(TierListService);

  readonly maxDrafts = MAX_DRAFTS;
  readonly isTournament = this.route.snapshot.data['planner'] === 'tournament';

  context = signal<PlannerContext | null>(null);
  loadState = signal<LoadState>(this.isTournament ? 'loading' : 'ready');
  analysisFailed = signal(false);

  readonly planList = signal<PlanTierList | null>(null);
  private readonly listStates = signal<ReadonlyMap<string, PlanListState>>(
    new Map(),
  );
  private readonly listState = computed((): PlanListState | null => {
    const list = this.planList();
    return list
      ? (this.listStates().get(list.slug) ?? { status: 'loading' })
      : null;
  });
  readonly listStatus = computed(() => this.listState()?.status ?? null);
  readonly pool = computed((): PlannerPool | null => {
    const state = this.listState();
    return (
      this.context()?.pool ?? (state?.status === 'ready' ? state.pool : null)
    );
  });
  readonly valuesFixed = computed(() => {
    const status = this.listStatus();
    return !!this.context() || (!!status && status !== 'unavailable');
  });
  private launchedList: string | null = null;

  private readonly detailsRequest$ = new Subject<DetailsRequest | null>();
  private readonly subscriptions = new Subscription();

  plannerForm!: FormGroup<{ drafts: FormArray<DraftFormGroup> }>;

  selectedDraft = signal(0);
  typechart = signal<TypeChart>({ team: [] });
  private readonly rawSummary = signal<Summary | undefined>(undefined);
  readonly summary = computed(() =>
    withPoolScores(this.rawSummary(), this.pool()?.tiers),
  );
  movechart = signal<MoveChart | undefined>(undefined);
  coverage = signal<Coverage | undefined>(undefined);

  private readonly chosenView = signal<PlannerView>('analysis');
  readonly mainView = computed((): PlannerView => {
    const view = this.chosenView();
    return view === 'list' && !this.pool() ? 'analysis' : view;
  });
  takenIds = signal<string[]>([]);
  readonly fitBudget = signal<SearchBudget | null>(null);
  readonly listPlan = computed((): TierListPlan | null => {
    const pool = this.pool();
    if (!pool) return null;
    const budget = this.fitBudget();
    const cheapest = cheapestCost(pool);
    return {
      key: pool.link.join('/'),
      team: this.takenIds(),
      maxCost:
        budget && cheapest !== null
          ? maxAffordableCost({ ...budget, cheapest })
          : null,
    };
  });
  private readonly openedList = signal<string | null>(null);
  readonly listOpened = computed(
    () => !!this.listPlan() && this.openedList() === this.listPlan()?.key,
  );
  readonly otherPicks = computed((): DraftedPick[] =>
    [...(this.context()?.owners ?? [])].map(([pokemonId, owner]) => ({
      pokemonId,
      teamName: owner.teamName,
      teamLogo: owner.teamLogo,
    })),
  );
  addBlocked = signal<string | null>(null);

  isLargeScreen = signal(false);
  panelOpen = signal(false);
  panelRatio = signal(DEFAULT_PANEL_RATIO);
  panelCustomized = signal(false);
  isResizing = signal(false);
  hasUnsavedEdits = signal(false);
  renaming = signal(false);

  readonly newDraftLink = draftLinks('').create;
  readonly teamEditor = viewChild(PlannerTeamComponent);

  private readonly pickerName =
    viewChildren<ElementRef<HTMLInputElement>>('pickerName');

  private lastSavedJson?: string;
  private addFeedbackTimeoutId?: ReturnType<typeof setTimeout>;
  private resizingPointerId: number | null = null;
  private resizeStartX = 0;
  private resizeStartRatio = DEFAULT_PANEL_RATIO;
  private resizeContainerWidth = 1;
  readonly textTabs = signal(false);
  private textTabsQuery?: MediaQueryList;
  private readonly onTextTabsChange = (event: MediaQueryListEvent) =>
    this.textTabs.set(event.matches);
  private largeScreenQuery?: MediaQueryList;
  private readonly onLargeScreenChange = (event: MediaQueryListEvent) => {
    this.isLargeScreen.set(event.matches);
    if (event.matches) this.panelOpen.set(false);
  };

  readonly saveStatus = computed((): SaveStatus => {
    const sync = this.plannerSync.stateOf(this.storageKey);
    if (sync === 'local')
      return this.hasUnsavedEdits()
        ? { icon: 'save', label: 'Saving in this browser', pending: true }
        : { icon: 'save', label: 'Saved in this browser', pending: false };
    if (sync === 'failed' && !this.hasUnsavedEdits())
      return {
        icon: 'cloud_off',
        label: 'Not saved to your account, only this browser',
        pending: false,
        failed: true,
      };
    if (sync === 'syncing' || this.hasUnsavedEdits())
      return {
        icon: 'cloud_upload',
        label: 'Saving to your account',
        pending: true,
      };
    return {
      icon: 'cloud_done',
      label: 'Saved to your account',
      pending: false,
    };
  });

  hasAnalysis = computed(
    () =>
      !!this.summary() ||
      !!this.typechart().team.length ||
      !!this.movechart() ||
      !!this.coverage(),
  );

  panelFlex = computed(() => {
    const percent = `${(this.panelRatio() * 100).toFixed(2)}%`;
    if (this.panelCustomized())
      return `0 0 max(${MIN_PANEL_WIDTH_REM}rem, ${percent})`;
    return `0 0 clamp(${MIN_PANEL_WIDTH_REM}rem, ${percent}, ${DEFAULT_PANEL_MAX_WIDTH_REM}rem)`;
  });

  constructor() {
    effect(() => {
      const key = this.listPlan()?.key;
      if (key && this.mainView() === 'list') this.openedList.set(key);
    });
  }

  ngOnInit(): void {
    this.largeScreenQuery = window.matchMedia(LARGE_SCREEN_QUERY);
    this.isLargeScreen.set(this.largeScreenQuery.matches);
    this.largeScreenQuery.addEventListener('change', this.onLargeScreenChange);
    this.textTabsQuery = window.matchMedia(TEXT_TABS_QUERY);
    this.textTabs.set(this.textTabsQuery.matches);
    this.textTabsQuery.addEventListener('change', this.onTextTabsChange);

    this.subscriptions.add(
      this.detailsRequest$
        .pipe(
          switchMap((request) => {
            if (!request) return of(null);
            return this.plannerService
              .getPlannerDetails(
                request.team,
                request.format,
                request.ruleset,
                request.source,
              )
              .pipe(
                map((planner) => ({ planner })),
                catchError(() => of({ planner: null })),
              );
          }),
        )
        .subscribe((result) => {
          const planner = result?.planner;
          this.analysisFailed.set(!!result && !planner);
          this.typechart.set(planner?.typechart ?? { team: [] });
          this.rawSummary.set(planner?.summary);
          this.movechart.set(planner?.movechart);
          this.coverage.set(planner?.coverage);
        }),
    );

    this.subscriptions.add(
      this.plannerSync.merged
        .pipe(filter((key) => key === this.storageKey && !!this.plannerForm))
        .subscribe(() => this.reloadMergedPlans()),
    );

    if (this.isTournament) {
      this.loadContext();
      this.subscriptions.add(
        this.tournamentPlanner
          .rosterChanged()
          .subscribe(() => this.refreshContext()),
      );
      return;
    }

    this.buildForm(this.initialDrafts());
  }

  loadContext(): void {
    this.loadState.set('loading');
    this.subscriptions.add(
      this.tournamentPlanner.load().subscribe({
        next: (context) => {
          if (!context) {
            this.loadState.set('no-tier-list');
            return;
          }
          this.context.set(context);
          this.buildForm(this.getStoredPlannerData());
          this.loadState.set('ready');
        },
        error: () => this.loadState.set('error'),
      }),
    );
  }

  private refreshContext(): void {
    const current = this.context();
    if (!current || !this.plannerForm) return;
    this.subscriptions.add(
      this.tournamentPlanner
        .load()
        .pipe(catchError(() => EMPTY))
        .subscribe((context) => {
          if (!context) return;
          const { options$ } = current.pool;
          options$.next(context.pool.options$.value);
          const next = { ...context, pool: { ...context.pool, options$ } };
          this.context.set(next);
          for (const group of this.draftArray.controls)
            this.applyContext(group, next);
          this.draftArray.updateValueAndValidity();
          this.updateDetails();
        }),
    );
  }

  private reloadMergedPlans(): void {
    this.lastSavedJson = safeStorage.get(this.storageKey) ?? undefined;
    this.buildForm(this.getStoredPlannerData());
    this.selectedDraft.update((index) =>
      Math.min(index, this.draftArray.length - 1),
    );
    this.hasUnsavedEdits.set(false);
    this.toast.info(
      'These plans were also changed on another device. Both sets are here now.',
    );
  }

  private initialDrafts(): Partial<LSDraftData>[] {
    const params = this.route.snapshot.queryParamMap;
    const listSlug = params.get(PLANNER_TIER_LIST_PARAM);
    const importedDraft = this.readImportedDraft(params.get('draft'));
    const planRef = readPlanParam(params.get(PLANNER_PLAN_PARAM));
    if (listSlug || planRef || params.has('draft')) this.clearQueryParams();

    const storedData = this.getStoredPlannerData().filter(
      (draft) => Object.keys(draft).length > 0,
    );
    const returning = planRef ? this.findPlan(storedData, planRef) : -1;
    if (returning !== -1) {
      this.selectedDraft.set(returning);
      if (!listSlug) return storedData;
      return storedData.map((draft, index) =>
        index === returning
          ? { ...draft, tierList: { slug: listSlug, name: '' } }
          : draft,
      );
    }
    if (listSlug) return this.draftsWithList(storedData, listSlug);
    if (!importedDraft) return storedData.length ? storedData : [{}];

    const importedName = normalizeName(importedDraft.draftName);
    const kept = storedData.filter(
      (stored) => normalizeName(stored.draftName) !== importedName,
    );
    if (kept.length >= MAX_DRAFTS) {
      this.toast.error(PLANNER_FULL);
      return storedData;
    }
    return [importedDraft, ...kept];
  }

  private findPlan(
    stored: Partial<LSDraftData>[],
    { index, name }: PlanRef,
  ): number {
    const matches = (draft?: Partial<LSDraftData>) =>
      !!draft && (draft.draftName ?? '') === name;
    return matches(stored[index]) ? index : stored.findIndex(matches);
  }

  private draftsWithList(
    stored: Partial<LSDraftData>[],
    slug: string,
  ): Partial<LSDraftData>[] {
    const existing = stored.findIndex((draft) => draft.tierList?.slug === slug);
    if (existing !== -1) {
      this.selectedDraft.set(existing);
      return stored;
    }
    if (stored.length >= MAX_DRAFTS) {
      this.toast.error(PLANNER_FULL);
      return stored;
    }
    this.launchedList = slug;
    this.selectedDraft.set(stored.length);
    return [...stored, { tierList: { slug, name: '' } }];
  }

  private buildForm(drafts: Partial<LSDraftData>[]): void {
    this.plannerForm = this.fb.group({
      drafts: new FormArray<DraftFormGroup>([]),
    });
    for (const data of drafts)
      this.draftArray.push(this.createDraftFormGroup(data), {
        emitEvent: false,
      });

    this.draftArray.valueChanges.subscribe(() =>
      this.hasUnsavedEdits.set(true),
    );
    this.draftArray.valueChanges
      .pipe(debounceTime(AUTOSAVE_DEBOUNCE_MS))
      .subscribe(() => this.setStoredPlannerData());

    this.updateDetails();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    this.flushPendingSave();
    clearTimeout(this.addFeedbackTimeoutId);
    this.textTabsQuery?.removeEventListener('change', this.onTextTabsChange);
    this.largeScreenQuery?.removeEventListener(
      'change',
      this.onLargeScreenChange,
    );
  }

  @HostListener('window:beforeunload')
  @HostListener('document:visibilitychange')
  flushPendingSave(): void {
    if (!this.hasUnsavedEdits() || !this.plannerForm) return;
    this.setStoredPlannerData();
  }

  get draftArray(): FormArray<DraftFormGroup> {
    return this.plannerForm.controls.drafts;
  }

  get draftSize(): number {
    return this.plannerForm?.controls.drafts.length ?? 0;
  }

  get draftFormGroup(): DraftFormGroup {
    return this.draftArray.at(this.selectedDraft());
  }

  get teamFormArray(): FormArray<TeamFormGroup> {
    return this.draftFormGroup.controls.team;
  }

  get isAtDraftLimit(): boolean {
    return this.draftSize >= MAX_DRAFTS;
  }

  selectDraft(index: number): void {
    this.renaming.set(false);
    this.selectedDraft.set(index);
    this.updateDetails();
  }

  setMainView(view: PlannerView | null): void {
    if (!view) return;
    this.chosenView.set(view);
  }

  onEnter(event: Event): void {
    if (event.target instanceof HTMLInputElement) event.preventDefault();
  }

  togglePanel(): void {
    this.panelOpen.update((open) => !open);
  }

  closePanel(): void {
    this.panelOpen.set(false);
  }

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (event.defaultPrevented) return;
    if (document.querySelector('.cdk-overlay-pane')) return;
    this.closePanel();
  }

  addToTeam(pokemon: { id: string; name: string }): void {
    const controls = this.teamFormArray.controls;
    const context = this.context();
    const reserved = reservedTiers(
      controls.map((control) => ({
        id: control.controls.pokemon.value?.id,
        tier: control.controls.tier.value,
        locked: control.controls.locked.value,
      })),
      context?.tierRequirements ?? [],
      this.draftFormGroup.controls.min.value ?? 0,
    );
    const tier = this.pool()?.tiers.get(pokemon.id)?.tier;
    const isOpen = (index: number) =>
      !controls[index].controls.locked.value &&
      !controls[index].controls.pokemon.value?.id;
    const free = controls.findIndex(
      (_, index) => isOpen(index) && !reserved[index],
    );
    const slotIndex =
      free !== -1
        ? free
        : controls.findIndex(
            (_, index) => isOpen(index) && reserved[index] === tier,
          );

    if (slotIndex === -1) {
      const anyOpen = controls.some((_, index) => isOpen(index));
      this.addBlocked.set(
        anyOpen
          ? 'Open slots are saved for required tiers.'
          : 'No open slot. Clear or unlock one first.',
      );
      clearTimeout(this.addFeedbackTimeoutId);
      this.addFeedbackTimeoutId = setTimeout(
        () => this.addBlocked.set(null),
        ADD_FEEDBACK_MS,
      );
      return;
    }

    this.addBlocked.set(null);
    this.teamFormArray
      .at(slotIndex)
      .controls.pokemon.setValue({ id: pokemon.id, name: pokemon.name });
  }

  renameCurrent(): void {
    this.renaming.set(true);
    setTimeout(() => {
      const input = this.pickerName()[0]?.nativeElement;
      input?.focus();
      input?.select();
    });
  }

  finishRename(): void {
    this.renaming.set(false);
  }

  async deleteCurrent(): Promise<void> {
    if (this.draftSize < 2) return;
    const index = this.selectedDraft();
    const name = this.draftArray.at(index).controls.draftName.value || 'Plan';
    const confirmed = await this.dialog.confirm(`Delete ${name}?`, {
      message: 'Deleted plans cannot be recovered.',
      confirmLabel: 'Delete',
      confirmColor: 'danger',
    });
    if (!confirmed) return;
    this.draftArray.removeAt(index);
    this.selectDraft(Math.min(index, this.draftSize - 1));
  }

  planPicks(group: DraftFormGroup): DraftPokemon[] {
    return group.controls.team.controls
      .map((control) => control.controls.pokemon.value)
      .filter((pokemon): pokemon is DraftPokemon => !!pokemon?.id);
  }

  addDraft(): void {
    if (this.isAtDraftLimit) return;
    this.draftArray.push(this.createDraftFormGroup({}));
    this.selectDraft(this.draftSize - 1);
  }

  copyToNew(index: number): void {
    if (this.isAtDraftLimit) return;
    const draftCopy = this.draftArray.at(index).clone();
    draftCopy.controls.draftName.setValue(
      this.availableName(`${draftCopy.controls.draftName.value} Copy`.trim()),
    );
    this.setDraftFormGroupSubscriptions(draftCopy);
    this.draftArray.push(draftCopy);
    this.selectDraft(this.draftSize - 1);
  }

  async chooseList(): Promise<void> {
    this.flushPendingSave();
    const group = this.draftFormGroup;
    const current = group.controls.tierList.value;
    const picked = await this.dialog.open<
      TierListPickerComponent,
      PickedTierList,
      TierListPickerData
    >(TierListPickerComponent, {
      heading: current ? 'Change Tier List' : 'Use a Tier List',
      size: 'md',
      data: {
        exclude: current?.slug,
        newList: {
          plan: planParam({
            index: this.selectedDraft(),
            name: group.controls.draftName.value,
          }),
          format: group.controls.format.value,
          ruleset: group.controls.ruleset.value,
        },
      },
    }).closed;
    if (!picked) return;

    const { slug, name, format, ruleset } = picked;
    this.forgetFailedList(slug);
    group.controls.tierList.setValue({ slug, name });
    group.controls.format.setValue(format);
    group.controls.ruleset.setValue(ruleset);
    const state = this.listStates().get(slug);
    if (state?.status === 'ready') this.applyPool(group, slug, state.pool);
    group.updateValueAndValidity();
    this.updateDetails();
  }

  removeList(): void {
    this.draftFormGroup.controls.tierList.setValue(null);
    this.updateDetails();
  }

  retryList(): void {
    const slug = this.planList()?.slug;
    if (!slug) return;
    this.forgetFailedList(slug);
    this.updateDetails();
  }

  private forgetFailedList(slug: string): void {
    if (this.listStates().get(slug)?.status === 'ready') return;
    this.listStates.update((states) => {
      const next = new Map(states);
      next.delete(slug);
      return next;
    });
  }

  private setListState(slug: string, state: PlanListState): void {
    this.listStates.update((states) => new Map(states).set(slug, state));
  }

  private loadList(slug: string): void {
    if (this.listStates().has(slug)) return;
    this.setListState(slug, { status: 'loading' });
    this.subscriptions.add(
      this.tierLists.getTierListBySlug(slug).subscribe({
        next: (view) => this.useList(slug, poolFromTierList(slug, view)),
        error: (error) => {
          const gone = LIST_GONE_STATUSES.includes(
            toApiError(error)?.status ?? 0,
          );
          this.setListState(slug, { status: gone ? 'unavailable' : 'failed' });
          this.updateDetails();
        },
      }),
    );
  }

  private useList(slug: string, pool: PlannerPool): void {
    this.setListState(slug, { status: 'ready', pool });
    let changed = false;
    for (const group of this.draftArray.controls) {
      if (group.controls.tierList.value?.slug !== slug) continue;
      if (this.launchedList === slug && group.controls.draftName.pristine) {
        group.controls.draftName.setValue(this.availableName(pool.name), {
          emitEvent: false,
        });
        this.launchedList = null;
        changed = true;
      }
      changed = this.applyPool(group, slug, pool) || changed;
    }
    if (changed) this.draftArray.updateValueAndValidity();
    this.updateDetails();
  }

  private applyPool(
    group: DraftFormGroup,
    slug: string,
    pool: PlannerPool,
  ): boolean {
    const { tierList, format, ruleset } = group.controls;
    let changed = false;
    if (tierList.value?.name !== pool.name) {
      tierList.setValue({ slug, name: pool.name }, { emitEvent: false });
      changed = true;
    }
    if (pool.format && format.value !== pool.format) {
      format.setValue(pool.format, { emitEvent: false });
      changed = true;
    }
    if (pool.ruleset && ruleset.value !== pool.ruleset) {
      ruleset.setValue(pool.ruleset, { emitEvent: false });
      changed = true;
    }
    return this.applyTiers(group, pool) || changed;
  }

  private poolFor(group: DraftFormGroup): PlannerPool | null {
    const context = this.context();
    if (context) return context.pool;
    const slug = group.controls.tierList.value?.slug;
    const state = slug ? this.listStates().get(slug) : undefined;
    return state?.status === 'ready' ? state.pool : null;
  }

  onPanelResizeStart(event: PointerEvent): void {
    const splitter = event.currentTarget as HTMLElement | null;
    const container = splitter?.closest('.planner__body') as HTMLElement | null;
    const panel = container?.querySelector(
      '.planner__panel',
    ) as HTMLElement | null;
    if (!splitter || !container || !panel) return;

    event.preventDefault();
    splitter.setPointerCapture(event.pointerId);

    this.resizingPointerId = event.pointerId;
    this.resizeStartX = event.clientX;
    this.resizeContainerWidth = Math.max(container.clientWidth, 1);
    this.resizeStartRatio = this.clampPanelRatio(
      panel.getBoundingClientRect().width / this.resizeContainerWidth,
      this.resizeContainerWidth,
    );
    this.setPanelRatio(this.resizeStartRatio);
    this.isResizing.set(true);
  }

  onPanelSplitterKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.05 : 0.02;

    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const container = (event.currentTarget as HTMLElement).closest(
        '.planner__body',
      ) as HTMLElement | null;
      const panel = container?.querySelector(
        '.planner__panel',
      ) as HTMLElement | null;
      if (!container || !panel) return;

      const containerWidth = Math.max(container.clientWidth, 1);
      const current = panel.getBoundingClientRect().width / containerWidth;
      const delta = event.key === 'ArrowLeft' ? -step : step;
      this.setPanelRatio(this.clampPanelRatio(current + delta, containerWidth));
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.panelCustomized.set(false);
      this.panelRatio.set(DEFAULT_PANEL_RATIO);
    }
  }

  @HostListener('document:pointermove', ['$event'])
  onDocumentPointerMove(event: PointerEvent): void {
    if (!this.isPointerResizing(event)) return;
    const deltaX = event.clientX - this.resizeStartX;
    this.setPanelRatio(
      this.clampPanelRatio(
        this.resizeStartRatio + deltaX / this.resizeContainerWidth,
        this.resizeContainerWidth,
      ),
    );
  }

  @HostListener('document:pointerup', ['$event'])
  @HostListener('document:pointercancel', ['$event'])
  onDocumentPointerEnd(event: PointerEvent): void {
    if (!this.isPointerResizing(event)) return;
    this.resizingPointerId = null;
    this.isResizing.set(false);
  }

  updateDetails(): void {
    const list = this.context()
      ? null
      : this.draftFormGroup.controls.tierList.value;
    this.planList.set(list);
    if (list) this.loadList(list.slug);

    const team = this.teamFormArray.controls
      .filter(
        (group) =>
          group.controls.pokemon.valid &&
          group.controls.pokemon.value !== null &&
          group.controls.pokemon.value.id !== '',
      )
      .map((group) => group.controls.pokemon.value!.id);

    this.takenIds.set(team);
    this.fitBudget.set(this.budgetFor(team.length));

    if (team.length && this.listStatus() === 'loading') return;

    this.detailsRequest$.next(
      team.length
        ? {
            team,
            format: this.draftFormGroup.controls.format.value,
            ruleset: this.draftFormGroup.controls.ruleset.value,
            source: this.analysisSource(),
          }
        : null,
    );
  }

  private analysisSource(): PlannerSource | null {
    const context = this.context();
    if (context) return context.tournament;
    const list = this.planList();
    return list && this.listStatus() === 'ready'
      ? { tierList: list.slug }
      : null;
  }

  private budgetFor(picked: number): SearchBudget | null {
    const controls = this.draftFormGroup.controls;
    if (controls.system.value !== 'points') return null;
    const spent = this.teamFormArray.controls.reduce(
      (sum, group) => sum + (group.controls.value.value ?? 0),
      0,
    );
    return {
      left: (controls.totalPoints.value ?? 0) - spent,
      requiredLeft: Math.max(0, (controls.min.value ?? 0) - picked),
    };
  }

  createDraftFormGroup(data: Partial<LSDraftData>): DraftFormGroup {
    const context = this.context();
    const max = context?.max ?? data?.max ?? 12;
    const group = new DraftFormGroup({
      format: context?.pool.format ?? data?.format,
      ruleset: context?.pool.ruleset ?? data?.ruleset,
      tierList: context ? null : data?.tierList,
      draftName: data?.draftName ?? this.unusedName(context ? 'Plan' : 'Draft'),
      min: context?.min ?? data?.min,
      max,
      system: context
        ? context.totalPoints
          ? 'points'
          : 'tiers'
        : data?.system,
      totalPoints: context?.totalPoints ?? data?.totalPoints,
      team: new FormArray(
        Array(max)
          .fill(null)
          .map((_, index) => new TeamFormGroup(data?.team?.[index])),
      ),
    });
    group.baseline = data?.baseline ?? [];
    this.sortLockedFirst(group);
    this.setDraftFormGroupSubscriptions(group);
    const pool = this.poolFor(group);
    if (context) this.applyContext(group, context);
    else if (pool) this.applyPool(group, data.tierList!.slug, pool);
    return group;
  }

  private takenNames(): Set<string> {
    return new Set(
      (this.plannerForm?.controls.drafts.controls ?? []).map((group) =>
        normalizeName(group.controls.draftName.value),
      ),
    );
  }

  private availableName(name: string): string {
    return this.takenNames().has(normalizeName(name))
      ? this.unusedName(name)
      : name;
  }

  private unusedName(prefix: string): string {
    const taken = this.takenNames();
    let number = 1;
    while (taken.has(normalizeName(`${prefix} ${number}`))) number++;
    return `${prefix} ${number}`;
  }

  private applyContext(group: DraftFormGroup, context: PlannerContext): void {
    const controls = group.controls.team.controls;
    const present = new Set(
      controls.map((control) => control.controls.pokemon.value?.id),
    );

    for (const pokemon of context.roster) {
      if (group.baseline.includes(pokemon.id)) continue;
      if (present.has(pokemon.id)) {
        controls
          .find((control) => control.controls.pokemon.value?.id === pokemon.id)
          ?.controls.locked.setValue(true, { emitEvent: false });
        continue;
      }
      const slot = controls.find(
        (control) =>
          !control.controls.locked.value && !control.controls.pokemon.value?.id,
      );
      if (!slot) break;
      slot.controls.pokemon.setValue(
        { id: pokemon.id, name: pokemon.name },
        { emitEvent: false },
      );
      slot.controls.locked.setValue(true, { emitEvent: false });
    }
    this.sortLockedFirst(group);
    group.baseline = context.roster.map((pokemon) => pokemon.id);
    group.controls.totalPoints.setValue(context.totalPoints, {
      emitEvent: false,
    });
    this.applyTiers(group, context.pool);
  }

  private sortLockedFirst(group: DraftFormGroup): void {
    const { team } = group.controls;
    const sorted = lockedFirst(
      team.controls,
      (slot) => slot.controls.locked.value,
    );
    if (sorted.every((slot, index) => slot === team.controls[index])) return;
    team.controls.splice(0, team.controls.length, ...sorted);
    team.updateValueAndValidity({ emitEvent: false });
  }

  private applyTiers(group: DraftFormGroup, pool: PlannerPool): boolean {
    let changed = false;
    for (const control of group.controls.team.controls) {
      const id = control.controls.pokemon.value?.id;
      const entry = id ? pool.tiers.get(id) : undefined;
      const tier = entry?.tier ?? '';
      const value = entry?.cost ?? null;
      if (control.controls.tier.value !== tier) {
        control.controls.tier.setValue(tier, { emitEvent: false });
        changed = true;
      }
      if (control.controls.value.value !== value) {
        control.controls.value.setValue(value, { emitEvent: false });
        changed = true;
      }
    }
    return changed;
  }

  private setDraftFormGroupSubscriptions(group: DraftFormGroup): void {
    group.controls.team.valueChanges.subscribe(() => {
      const pool = this.poolFor(group);
      if (pool) this.applyTiers(group, pool);
    });

    group.controls.max.valueChanges
      .pipe(debounceTime(500))
      .subscribe((value: number | null) => {
        if (!value) return;
        group.controls.min.setValidators([
          Validators.required,
          Validators.min(0),
          maxValidator(value),
        ]);
        group.controls.min.updateValueAndValidity();
        this.adjustTeamArray(group.controls.team, value);
      });

    merge(
      group.controls.ruleset.valueChanges.pipe(distinctUntilChanged()),
      group.controls.team.valueChanges,
    ).subscribe(() => this.updateDetails());
  }

  private adjustTeamArray(team: FormArray<TeamFormGroup>, newSize: number) {
    const currentSize = team.length;
    if (newSize > currentSize) {
      for (let i = currentSize; i < newSize; i++)
        team.push(new TeamFormGroup());
    } else if (newSize < currentSize) {
      for (let i = currentSize; i > newSize; i--) team.removeAt(i - 1);
    }
  }

  private setPanelRatio(ratio: number): void {
    this.panelCustomized.set(true);
    this.panelRatio.set(ratio);
  }

  private clampPanelRatio(ratio: number, containerWidth: number): number {
    const minRatio = Math.min(
      remToPx(MIN_PANEL_WIDTH_REM) / containerWidth,
      MAX_PANEL_RATIO,
    );
    return Math.min(MAX_PANEL_RATIO, Math.max(minRatio, ratio));
  }

  private isPointerResizing(event: PointerEvent): boolean {
    if (!this.isResizing()) return false;
    return (
      this.resizingPointerId === null ||
      event.pointerId === this.resizingPointerId
    );
  }

  private clearQueryParams(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
      replaceUrl: true,
    });
  }

  private readImportedDraft(
    draftParam: string | null,
  ): Partial<LSDraftData> | null {
    if (!draftParam) return null;

    let importedDraft: Partial<LSDraftData> | null = null;
    try {
      const parsed = JSON.parse(decodeURIComponent(draftParam));
      importedDraft = this.sanitizeDraftData(parsed);
      importedDraft.draftName = importedDraft.draftName || 'Imported Draft';
      if (!importedDraft.draftName.endsWith('*')) {
        importedDraft.draftName += '*';
      }
    } catch (err) {
      console.warn('Invalid draft query param:', err);
    }

    return importedDraft;
  }

  private isValidTeamData(team: any): team is LSTeamData {
    return (
      typeof team.id === 'string' &&
      (typeof team.value === 'number' || team.value === null) &&
      typeof team.tier === 'string' &&
      (team.locked === undefined || typeof team.locked === 'boolean')
    );
  }

  private sanitizeDraftData(data: any): Partial<LSDraftData> {
    const tierList = readPlanTierList(data.tierList);
    return {
      ...(tierList ? { tierList } : {}),
      format: ensureString(data.format),
      ruleset: ensureString(data.ruleset),
      draftName: ensureString(data.draftName),
      min: ensureNumber(data.min),
      max: ensureNumber(data.max),
      system: ensureString(data.system),
      totalPoints: ensureNumber(data.totalPoints),
      team: Array.isArray(data.team)
        ? data.team.filter(this.isValidTeamData)
        : [],
      ...(Array.isArray(data.baseline)
        ? {
            baseline: data.baseline.filter(
              (id: unknown): id is string => typeof id === 'string',
            ),
          }
        : {}),
    };
  }

  private get storageKey(): string {
    return this.context()?.storageKey ?? FREE_STORAGE_KEY;
  }

  private getStoredPlannerData(): Partial<LSDraftData>[] {
    const parsedData = safeStorage.getJson<unknown>(this.storageKey);
    if (Array.isArray(parsedData) && parsedData.length > 0) {
      return parsedData.map((data) => this.sanitizeDraftData(data));
    }
    return [{}];
  }

  private setStoredPlannerData(): void {
    const lsData = this.draftArray.controls.map((group) => {
      const name = group.controls.draftName.value;
      if (name.endsWith('*'))
        group.controls.draftName.setValue(name.slice(0, -1), {
          emitEvent: false,
        });
      const draft = group.getRawValue();

      return {
        format: draft.format,
        ruleset: draft.ruleset,
        draftName: draft.draftName,
        min: draft.min,
        max: draft.max,
        system: draft.system,
        totalPoints: draft.totalPoints,
        team: draft.team
          .map((pokemonData) => ({
            id: pokemonData.pokemon?.id,
            tier: pokemonData.tier,
            value: pokemonData.value,
            locked: pokemonData.locked,
          }))
          .filter(
            (pokemonData) =>
              pokemonData.id !== '' && this.isValidTeamData(pokemonData),
          ),
        ...(this.isTournament ? { baseline: group.baseline } : {}),
        ...(draft.tierList ? { tierList: draft.tierList } : {}),
      };
    });
    const json = JSON.stringify(lsData);
    if (json !== this.lastSavedJson) {
      safeStorage.set(this.storageKey, json);
      this.plannerSync.push(this.storageKey, json);
      this.lastSavedJson = json;
    }
    this.hasUnsavedEdits.set(false);
  }
}

function normalizeName(name?: string): string {
  return (name ?? '').trim().toLowerCase();
}

function remToPx(rem: number): number {
  const rootFontSize = parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );
  return (
    rem *
    (Number.isFinite(rootFontSize) && rootFontSize > 0 ? rootFontSize : 16)
  );
}

function maxValidator(max: number) {
  return (control: { value: any; setValue: (value: number) => void }) => {
    if (control.value > max) {
      control.setValue(max);
      return { maxExceeded: true };
    }
    return null;
  };
}

export class TeamFormGroup extends FormGroup<{
  pokemon: FormControl<DraftPokemon | null>;
  tier: FormControl<string>;
  value: FormControl<number | null>;
  locked: FormControl<boolean>;
}> {
  constructor(data?: {
    name?: string;
    id?: string;
    value?: number | null;
    tier?: string;
    locked?: boolean;
  }) {
    super({
      tier: new FormControl(data?.tier ?? '', {
        nonNullable: true,
      }),
      value: new FormControl(data?.value ?? null),
      locked: new FormControl(data?.locked ?? false, {
        nonNullable: true,
      }),
      pokemon: new FormControl(
        data?.id
          ? { id: data.id, name: data.name ?? getNameByPid(data.id) }
          : null,
      ),
    });
  }

  clone(): TeamFormGroup {
    return new TeamFormGroup({
      id: this.controls.pokemon?.value?.id,
      tier: this.controls.tier.value,
      value: this.controls.value.value ?? undefined,
      locked: this.controls.locked.value,
    });
  }
}

export class DraftFormGroup extends FormGroup<{
  format: FormControl<string>;
  ruleset: FormControl<string>;
  draftName: FormControl<string>;
  min: FormControl<number>;
  max: FormControl<number>;
  system: FormControl<string>;
  totalPoints: FormControl<number>;
  tierList: FormControl<PlanTierList | null>;
  team: FormArray<TeamFormGroup>;
}> {
  baseline: string[] = [];

  constructor(data: {
    format?: string;
    ruleset?: string;
    draftName?: string;
    min?: number;
    max?: number;
    system?: string;
    totalPoints?: number;
    tierList?: PlanTierList | null;
    team: FormArray<TeamFormGroup>;
  }) {
    super({
      format: new FormControl(data?.format ?? 'Singles', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      ruleset: new FormControl(data?.ruleset ?? DEFAULT_RULESET, {
        nonNullable: true,
        validators: [Validators.required],
      }),
      draftName: new FormControl(data?.draftName ?? '', {
        nonNullable: true,
      }),
      min: new FormControl(data?.min ?? 10, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(0)],
      }),
      max: new FormControl(data?.max ?? 12, {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.min(0),
          Validators.max(18),
        ],
      }),
      system: new FormControl(data?.system ?? 'points', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      totalPoints: new FormControl(data?.totalPoints ?? 100, {
        nonNullable: true,
      }),
      tierList: new FormControl<PlanTierList | null>(data?.tierList ?? null),
      team: data.team,
    });
  }

  clone(): DraftFormGroup {
    const copy = new DraftFormGroup({
      format: this.controls.format.value,
      ruleset: this.controls.ruleset.value,
      draftName: this.controls.draftName.value,
      min: this.controls.min.value,
      max: this.controls.max.value,
      system: this.controls.system.value,
      totalPoints: this.controls.totalPoints.value,
      tierList: this.controls.tierList.value,
      team: new FormArray(
        this.controls.team.controls.map((pokemon) => pokemon.clone()),
      ),
    });
    copy.baseline = [...this.baseline];
    return copy;
  }
}
