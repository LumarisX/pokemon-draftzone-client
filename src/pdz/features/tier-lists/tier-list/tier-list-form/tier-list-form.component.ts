import {
  CdkDrag,
  CdkDragHandle,
  CdkDragPreview,
  CdkDropList,
} from '@angular/cdk/drag-drop';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DataService } from '@pdz/core/services/data.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { first } from 'rxjs/operators';
import {
  TierListMeta,
  TierListSettings,
  TierPokemon,
} from '@pdz/features/tier-lists/tier-list.model';
import {
  ClientTierPokemon,
  SaveResult,
  TierListService,
} from '@pdz/features/tier-lists/tier-list.service';
import {
  ExportList,
  TierListExportService,
} from '@pdz/features/tier-lists/tier-list-export.service';
import { TierListEditGate } from '@pdz/features/tier-lists/tier-list-edit-gate.service';
import { TierListLegalityComponent } from '@pdz/features/tier-lists/tier-list-legality/tier-list-legality.component';
import { injectPlannerReturn } from '@pdz/features/tier-lists/planner-return';
import { tierListBase } from '@pdz/features/tier-lists/tier-list-links';
import {
  confirmDraftRulesUnlock,
  DRAFT_RULES_LOCK,
  TIER_LIST_LOCKED_CODE,
} from '@pdz/features/tier-lists/tier-list-lock';
import { SettingsLockComponent } from '@pdz/features/league-zone/tournament-settings/settings-lock.component';
import {
  ShareDialogData,
  ShareDialogResult,
  TierListShareComponent,
} from '@pdz/features/tier-lists/tier-list-share/tier-list-share.component';
import {
  TierListSettingsDialogComponent,
  TierListSettingsDialogData,
  TierListSettingsResult,
} from '../tier-list-settings-dialog/tier-list-settings-dialog.component';
import {
  BANNED_LABEL,
  ListBans,
  matchesSearchText,
  SORT_MAP,
  SORT_OPTIONS,
  SortOption,
  toBanId,
  UNTIERED_LABEL,
} from '../tier-list.utils';
import {
  TierBansDialogComponent,
  TierBansDialogData,
} from './tier-bans-dialog/tier-bans-dialog.component';
import {
  TierPokemonDialogComponent,
  TierPokemonDialogData,
} from './tier-pokemon-dialog/tier-pokemon-dialog.component';
import {
  TierDialogData,
  TierDialogResult,
  TierEditDialogComponent,
} from './tier-edit-dialog/tier-edit-dialog.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { TierTouchBoardComponent } from './tier-touch-board/tier-touch-board.component';

const TOUCH_LAYOUT_QUERY =
  '(max-width: 767.98px), (hover: none) and (pointer: coarse)';

export type EditTierPokemon = TierPokemon;

interface MoveRecord {
  pokemon: EditTierPokemon;
  fromTier: EditableTier;
  fromIndex: number;
  toTier: EditableTier;
}

interface TierSnapshot {
  tier: EditableTier;
  name: string;
  cost?: number;
}

interface HistoryEntry {
  moves: MoveRecord[];
  bans?: { before: ListBans; after: ListBans };
  tiers?: { before: TierSnapshot[]; after: TierSnapshot[] };
}

interface EditableTier {
  id?: string;
  name: string;
  cost?: number;
  pokemon: EditTierPokemon[];
}

@Component({
  selector: 'pdz-tier-list-form',
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDragPreview,
    CdkDropList,
    FormsModule,
    RouterLink,
    EmptyStateComponent,
    TooltipDirective,
    ReactiveFormsModule,
    SpriteComponent,
    SkeletonLayoutComponent,
    IconComponent,
    ButtonComponent,
    FieldComponent,
    InputDirective,
    SelectComponent,
    SelectOptionComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    PageComponent,
    PageHeaderComponent,
    SettingsLockComponent,
    ChipComponent,
    TierTouchBoardComponent,
  ],
  templateUrl: './tier-list-form.component.html',
  styleUrls: ['./tier-list-form.component.scss'],
  host: {
    '[class.is-touch]': 'touch()',
    '(document:pointermove)': 'onDocumentPointerMove($event)',
    '(document:pointerup)': 'onDocumentPointerUp($event)',
    '(document:pointercancel)': 'onDocumentPointerCancel($event)',
    '(window:keydown)': 'onKeyDown($event)',
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class TierListFormComponent implements OnInit, OnDestroy {
  private tierListService = inject(TierListService);
  private dataService = inject(DataService);
  private dialogs = inject(DialogService);
  private toasts = inject(ToastService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);

  tiers = signal<EditableTier[] | undefined>(undefined);
  untiered = signal<EditableTier | undefined>(undefined);
  sortBy = signal<SortOption>('BST');
  searchText = signal<string>('');
  isLoading = signal<boolean>(false);
  readonly isSaving = signal(false);
  private readonly touchQuery = window.matchMedia?.(TOUCH_LAYOUT_QUERY);
  readonly touch = signal(this.touchQuery?.matches ?? false);
  private readonly onTouchChange = (event: MediaQueryListEvent) =>
    this.touch.set(event.matches);
  hasUnsavedChanges = signal<boolean>(false);
  tierListName = signal<string>('Tier List');
  ruleset = signal<string | undefined>(undefined);
  meta = signal<TierListMeta | null>(null);
  loadFailed = signal(false);
  readonly unlocked = signal(false);
  readonly draftLock = DRAFT_RULES_LOCK;
  readonly showLock = computed(() => !!this.meta()?.locked);
  readonly locked = computed(() => this.showLock() && !this.unlocked());

  private readonly router = inject(Router);
  private readonly exporter = inject(TierListExportService);
  private readonly rulesets = inject(RulesetLabels);
  private readonly league = inject(LeagueZoneService);
  private readonly gate = inject(TierListEditGate);
  readonly planner = injectPlannerReturn();
  readonly behind = computed(() => {
    const tournament = this.meta()?.tournament;
    return tournament?.behind ? tournament : null;
  });
  readonly canShare = computed(() => {
    const meta = this.meta();
    return !!meta && !meta.tournament && meta.access === 'manage';
  });
  readonly base = computed(() =>
    tierListBase(this.league, this.meta()?.slug ?? this.tierListService.tierListId()),
  );
  readonly viewLink = computed(() => this.base());
  readonly historyLink = computed(() => [...this.base(), 'history']);

  banned = signal<EditableTier | undefined>(undefined);
  readonly listBans = signal<ListBans>({ moves: [], abilities: [] });
  readonly banNames = computed(() => [
    ...this.listBans().moves,
    ...this.listBans().abilities,
  ]);
  readonly banLabel = computed(() => {
    const { moves, abilities } = this.listBans();
    const parts = [
      ...(moves.length ? [`${moves.length} ${moves.length === 1 ? 'Move' : 'Moves'}`] : []),
      ...(abilities.length
        ? [`${abilities.length} ${abilities.length === 1 ? 'Ability' : 'Abilities'}`]
        : []),
    ];
    return parts.join(', ') || 'Ban Moves or Abilities';
  });
  readonly DEFAULT_NULL_PANEL_RATIO = 2 / 3;
  readonly MIN_NULL_PANEL_RATIO = 0.2;
  readonly MAX_NULL_PANEL_RATIO = 0.8;
  nullPanelRatio = signal<number>(this.DEFAULT_NULL_PANEL_RATIO);
  untieredPanelFlex = computed(
    () => `${this.nullPanelRatio().toFixed(4)} 1 0%`,
  );
  bannedPanelFlex = computed(
    () => `${(1 - this.nullPanelRatio()).toFixed(4)} 1 0%`,
  );
  isResizingNullPanel = signal<boolean>(false);

  private resizingPointerId: number | null = null;
  private resizeStartY = 0;
  private resizeStartRatio = this.DEFAULT_NULL_PANEL_RATIO;
  private resizeContainerHeight = 1;

  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private oldestEntry: HistoryEntry | null = null;
  private savedEntry: HistoryEntry | null = null;
  private hasLooseEdits = false;
  readonly MAX_HISTORY = 50;
  canUndo = signal(false);
  canRedo = signal(false);

  flashedPokemonIds = signal<Set<string>>(new Set());
  private flashTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

  selectedPokemonIds = signal<Set<string>>(new Set());
  lastSelectedPokemon: { pokemon: EditTierPokemon; tier: EditableTier } | null =
    null;
  isDragging = signal<boolean>(false);

  draggedPokemon: EditTierPokemon | null = null;
  draggedFromTier: EditableTier | null = null;
  dragOverTier = signal<EditableTier | null>(null);
  dragCount = signal<number>(0);

  ngOnInit(): void {
    this.touchQuery?.addEventListener('change', this.onTouchChange);
    this.loadTierList();
  }

  ngOnDestroy(): void {
    this.touchQuery?.removeEventListener('change', this.onTouchChange);
    this.stopNullPanelResize();
  }

  loadTierList(): void {
    this.isLoading.set(true);
    this.tierListService
      .getTierListEdit()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          if (data.name) this.tierListName.set(data.name);
          this.ruleset.set(data.ruleset);
          this.meta.set(data.meta ?? null);
          this.loadFailed.set(false);
          const bannedPokemon = (data.banned ?? []).map((pokemon) => {
            const copy = { ...pokemon };
            delete copy.draftBanned;
            return copy;
          });

          this.undoStack = [];
          this.redoStack = [];
          this.oldestEntry = null;
          this.savedEntry = null;
          this.hasLooseEdits = false;
          this.canUndo.set(false);
          this.canRedo.set(false);
          this.untiered.set({ name: UNTIERED_LABEL, pokemon: [...(data.untiered ?? [])] });
          this.banned.set({ name: BANNED_LABEL, pokemon: bannedPokemon });
          this.listBans.set({
            moves: data.bannedMoves ?? [],
            abilities: data.bannedAbilities ?? [],
          });
          this.tiers.set(data.tierList.map((tier) => ({ ...tier, pokemon: [...tier.pokemon] })));
          this.applySort();
          this.isLoading.set(false);
          this.hasUnsavedChanges.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.loadFailed.set(true);
        },
      });
  }

  onDragStart(
    event: DragEvent,
    pokemon: EditTierPokemon,
    tier: EditableTier,
  ): void {
    this.draggedPokemon = pokemon;
    this.draggedFromTier = tier;
    this.isDragging.set(true);
    const selectedIds = this.selectedPokemonIds();
    this.dragCount.set(
      selectedIds.has(pokemon.id) && selectedIds.size > 1
        ? selectedIds.size
        : 1,
    );
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', pokemon.id);
    }
  }

  onDragEnd(): void {
    this.draggedPokemon = null;
    this.draggedFromTier = null;
    this.dragOverTier.set(null);
    this.dragCount.set(0);
    setTimeout(() => this.isDragging.set(false), 100);
  }

  onNullPanelResizeStart(event: PointerEvent): void {
    const splitter = event.currentTarget as HTMLElement | null;
    const container = splitter?.closest(
      '.tier-container--null',
    ) as HTMLElement | null;
    if (!splitter || !container) return;

    event.preventDefault();
    splitter.setPointerCapture(event.pointerId);

    this.resizingPointerId = event.pointerId;
    this.resizeStartY = event.clientY;
    this.resizeStartRatio = this.nullPanelRatio();
    this.resizeContainerHeight = Math.max(container.clientHeight, 1);
    this.isResizingNullPanel.set(true);
  }

  onNullPanelSplitterKeyDown(event: KeyboardEvent): void {
    const fineStep = 0.02;
    const coarseStep = 0.05;
    const step = event.shiftKey ? coarseStep : fineStep;

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.nullPanelRatio.update((ratio) =>
        this.clampNullPanelRatio(ratio - step),
      );
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.nullPanelRatio.update((ratio) =>
        this.clampNullPanelRatio(ratio + step),
      );
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      this.nullPanelRatio.set(this.DEFAULT_NULL_PANEL_RATIO);
    }
  }

  onDocumentPointerMove(event: PointerEvent): void {
    if (!this.isResizingNullPanel()) return;
    if (
      this.resizingPointerId !== null &&
      event.pointerId !== this.resizingPointerId
    ) {
      return;
    }

    const deltaY = event.clientY - this.resizeStartY;
    const nextRatio =
      this.resizeStartRatio + deltaY / this.resizeContainerHeight;
    this.nullPanelRatio.set(this.clampNullPanelRatio(nextRatio));
  }

  onDocumentPointerUp(event: PointerEvent): void {
    if (!this.isResizingNullPanel()) return;
    if (
      this.resizingPointerId !== null &&
      event.pointerId !== this.resizingPointerId
    ) {
      return;
    }

    this.stopNullPanelResize();
  }

  onDocumentPointerCancel(event: PointerEvent): void {
    if (!this.isResizingNullPanel()) return;
    if (
      this.resizingPointerId !== null &&
      event.pointerId !== this.resizingPointerId
    ) {
      return;
    }

    this.stopNullPanelResize();
  }

  private stopNullPanelResize(): void {
    this.resizingPointerId = null;
    this.isResizingNullPanel.set(false);
  }

  private clampNullPanelRatio(value: number): number {
    return Math.max(
      this.MIN_NULL_PANEL_RATIO,
      Math.min(this.MAX_NULL_PANEL_RATIO, value),
    );
  }

  onDragOver(event: DragEvent, tier: EditableTier): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    if (this.dragOverTier() !== tier) {
      this.dragOverTier.set(tier);
    }
  }

  onDragLeave(event: DragEvent, tier: EditableTier): void {
    const relatedTarget = event.relatedTarget as Node | null;
    const currentTarget = event.currentTarget as Node;
    if (relatedTarget && currentTarget.contains(relatedTarget)) return;
    if (this.dragOverTier() === tier) {
      this.dragOverTier.set(null);
    }
  }

  onDrop(event: DragEvent, targetTier: EditableTier): void {
    event.preventDefault();
    this.dragOverTier.set(null);

    const pokemon = this.draggedPokemon;
    const fromTier = this.draggedFromTier;

    this.draggedPokemon = null;
    this.draggedFromTier = null;
    this.isDragging.set(false);

    if (!pokemon || !fromTier || fromTier === targetTier) return;

    const selectedIds = this.selectedPokemonIds();
    if (selectedIds.has(pokemon.id) && selectedIds.size > 1) {
      this.moveSelectedToTier(targetTier);
      return;
    }

    this.movePokemon(pokemon, fromTier, targetTier);
  }

  private movePokemon(
    pokemon: EditTierPokemon,
    fromTier: EditableTier,
    toTier: EditableTier,
  ): void {
    const fromIndex = fromTier.pokemon.indexOf(pokemon);
    if (fromIndex === -1 || fromTier === toTier) return;
    this.pushHistory({ moves: [{ pokemon, fromTier, fromIndex, toTier }] });

    fromTier.pokemon.splice(fromIndex, 1);
    toTier.pokemon.push(pokemon);
    toTier.pokemon.sort(SORT_MAP[this.sortBy()]);

    this.flashPokemon([pokemon.id]);
    this.hasUnsavedChanges.set(true);
  }

  isTierDragOver(tier: EditableTier): boolean {
    return this.dragOverTier() === tier;
  }

  isUntiered(tier: EditableTier): boolean {
    return tier === this.untiered();
  }

  private flashPokemon(ids: string[]): void {
    const current = new Set(this.flashedPokemonIds());
    ids.forEach((id) => {
      current.add(id);
      const existing = this.flashTimeouts.get(id);
      if (existing) clearTimeout(existing);
      const t = setTimeout(() => {
        this.flashedPokemonIds.update((s) => {
          const next = new Set(s);
          next.delete(id);
          return next;
        });
        this.flashTimeouts.delete(id);
      }, 600);
      this.flashTimeouts.set(id, t);
    });
    this.flashedPokemonIds.set(current);
  }

  isPokemonFlashing(pokemon: EditTierPokemon): boolean {
    return this.flashedPokemonIds().has(pokemon.id);
  }

  private spriteCache = new WeakMap<
    EditTierPokemon,
    { formes: EditTierPokemon['formes']; ref: EditTierPokemon }
  >();

  spriteFor(pokemon: EditTierPokemon): EditTierPokemon {
    if (!pokemon.formes?.length) return pokemon;
    const cached = this.spriteCache.get(pokemon);
    if (cached && cached.formes === pokemon.formes) return cached.ref;
    const ref = { ...pokemon, draftFormes: pokemon.formes };
    this.spriteCache.set(pokemon, { formes: pokemon.formes, ref });
    return ref;
  }

  readonly spriteRef = (pokemon: EditTierPokemon): EditTierPokemon =>
    this.spriteFor(pokemon);

  private pushHistory(entry: HistoryEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.MAX_HISTORY) {
      this.oldestEntry = this.undoStack.shift() ?? null;
    }
    this.redoStack = [];
    this.canUndo.set(true);
    this.canRedo.set(false);
  }

  private currentEntry(): HistoryEntry | null {
    return this.undoStack.at(-1) ?? this.oldestEntry;
  }

  private refreshUnsaved(): void {
    this.hasUnsavedChanges.set(
      this.hasLooseEdits || this.currentEntry() !== this.savedEntry,
    );
  }

  private markLooseEdit(): void {
    this.hasLooseEdits = true;
    this.hasUnsavedChanges.set(true);
  }

  private snapshotTiers(): TierSnapshot[] {
    return (this.tiers() ?? []).map((tier) => ({
      tier,
      name: tier.name,
      cost: tier.cost,
    }));
  }

  private restoreTiers(snapshot: TierSnapshot[]): void {
    this.tiers.set(
      snapshot.map(({ tier, name, cost }) => {
        tier.name = name;
        tier.cost = cost;
        return tier;
      }),
    );
    this.applySort();
  }

  private changeTiers(change: (tiers: EditableTier[]) => EditableTier[]): void {
    const before = this.snapshotTiers();
    this.tiers.set(change([...(this.tiers() ?? [])]));
    const after = this.snapshotTiers();
    const same =
      before.length === after.length &&
      before.every(
        ({ tier, name, cost }, index) =>
          tier === after[index].tier &&
          name === after[index].name &&
          cost === after[index].cost,
      );
    if (same) return;
    this.pushHistory({ moves: [], tiers: { before, after } });
    this.hasUnsavedChanges.set(true);
  }

  onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    const isTyping =
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable;

    if (target.ownerDocument.querySelector('dialog[open]')) return;
    if (this.isSaving()) return;

    if (event.key === 'Escape') {
      this.clearSelection();
      return;
    }

    if (isTyping) return;

    if (event.ctrlKey || event.metaKey) {
      if (event.key === 'z' && !event.shiftKey) {
        event.preventDefault();
        this.undo();
      } else if (event.key === 'y' || (event.key === 'z' && event.shiftKey)) {
        event.preventDefault();
        this.redo();
      } else if (event.key === 's') {
        event.preventDefault();
        if (this.hasUnsavedChanges() && !this.isLoading()) {
          this.saveTierList();
        }
      } else if (event.key === 'a') {
        event.preventDefault();
        this.selectAll();
      }
    } else {
      if (event.key === 'Delete' || event.key === 'Backspace') {
        const untiered = this.untiered();
        if (this.selectedPokemonIds().size > 0 && untiered) {
          this.moveSelectedToTier(untiered);
        }
      } else if (event.key === 'b') {
        const bannedTier = this.banned();
        if (this.selectedPokemonIds().size > 0 && bannedTier) {
          this.moveSelectedToTier(bannedTier);
        }
      }
    }
  }

  selectAll(): void {
    const tiers = this.tiers();
    const nullTier = this.untiered();
    const bannedTier = this.banned();
    if (!tiers) return;

    const allTiers = [...tiers];
    if (nullTier) allTiers.push(nullTier);
    if (bannedTier) allTiers.push(bannedTier);

    const newSelected = new Set<string>();
    allTiers.forEach((tier) => {
      tier.pokemon.forEach((p) => {
        if (this.filterPokemon(p)) newSelected.add(p.id);
      });
    });
    this.selectedPokemonIds.set(newSelected);
  }

  undo(): void {
    if (this.undoStack.length === 0) return;
    const entry = this.undoStack.pop()!;

    const sortedMoves = [...entry.moves].sort((a, b) =>
      a.fromTier === b.fromTier ? a.fromIndex - b.fromIndex : 0,
    );

    sortedMoves.forEach((move) => {
      const currentIdx = move.toTier.pokemon.indexOf(move.pokemon);
      if (currentIdx === -1) return;
      move.toTier.pokemon.splice(currentIdx, 1);
      move.fromTier.pokemon.splice(move.fromIndex, 0, move.pokemon);
    });
    if (entry.tiers) this.restoreTiers(entry.tiers.before);
    if (entry.bans) this.applyBans(entry.bans.before);

    this.redoStack.push(entry);
    this.canUndo.set(this.undoStack.length > 0);
    this.canRedo.set(true);
    this.refreshUnsaved();
    this.tiers.set([...(this.tiers() ?? [])]);
    this.flashPokemon(entry.moves.map((m) => m.pokemon.id));
  }

  redo(): void {
    if (this.redoStack.length === 0) return;
    const entry = this.redoStack.pop()!;

    entry.moves.forEach((move) => {
      const currentIdx = move.fromTier.pokemon.indexOf(move.pokemon);
      if (currentIdx === -1) return;
      move.fromTier.pokemon.splice(currentIdx, 1);
      move.toTier.pokemon.push(move.pokemon);
      move.toTier.pokemon.sort(SORT_MAP[this.sortBy()]);
    });
    if (entry.tiers) this.restoreTiers(entry.tiers.after);
    if (entry.bans) this.applyBans(entry.bans.after);

    this.undoStack.push(entry);
    this.canUndo.set(true);
    this.canRedo.set(this.redoStack.length > 0);
    this.refreshUnsaved();
    this.tiers.set([...(this.tiers() ?? [])]);
    this.flashPokemon(entry.moves.map((m) => m.pokemon.id));
  }

  onPokemonKey(
    pokemon: EditTierPokemon,
    tier: EditableTier,
    event: Event,
  ): void {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    this.onPokemonClick(pokemon, tier, event as KeyboardEvent);
  }

  onPokemonClick(
    pokemon: EditTierPokemon,
    tier: EditableTier,
    event: MouseEvent | KeyboardEvent,
  ): void {
    event.stopPropagation();

    if (this.isDragging()) {
      return;
    }

    const selectedIds = this.selectedPokemonIds();

    if (event.ctrlKey || event.metaKey) {
      const newSelected = new Set(selectedIds);
      if (newSelected.has(pokemon.id)) {
        newSelected.delete(pokemon.id);
      } else {
        newSelected.add(pokemon.id);
      }
      this.selectedPokemonIds.set(newSelected);
      this.lastSelectedPokemon = { pokemon, tier };
      return;
    }

    if (event.shiftKey && this.lastSelectedPokemon) {
      const newSelected = new Set(selectedIds);
      const rangeSelection = this.getPokemonRange(this.lastSelectedPokemon, {
        pokemon,
        tier,
      });
      rangeSelection.forEach((id) => newSelected.add(id));
      this.selectedPokemonIds.set(newSelected);
      return;
    }

    this.togglePokemonSelection(pokemon, tier);
  }

  onEditPokemon(pokemon: EditTierPokemon, event: Event): void {
    event.stopPropagation();
    this.openPokemonDialog(pokemon);
  }

  async openDetails(pokemon: EditTierPokemon): Promise<void> {
    const selected = this.selectedPokemonIds();
    await this.openPokemonDialog(pokemon);
    this.selectedPokemonIds.set(selected);
  }

  addToSelection(ids: string[]): void {
    this.selectedPokemonIds.update((current) => new Set([...current, ...ids]));
  }

  togglePokemonSelection(pokemon: EditTierPokemon, tier: EditableTier): void {
    const newSelected = new Set(this.selectedPokemonIds());
    if (!newSelected.delete(pokemon.id)) newSelected.add(pokemon.id);
    this.selectedPokemonIds.set(newSelected);
    this.lastSelectedPokemon = { pokemon, tier };
  }

  private allGroups(): EditableTier[] {
    return [
      ...(this.tiers() ?? []),
      ...[this.untiered(), this.banned()].filter(
        (group): group is EditableTier => !!group,
      ),
    ];
  }

  private groupOf(pokemon: EditTierPokemon): EditableTier | undefined {
    return this.allGroups().find((group) => group.pokemon.includes(pokemon));
  }

  private neighborOf(
    pokemon: EditTierPokemon,
    direction: 'prev' | 'next',
  ): EditTierPokemon | undefined {
    const group = this.groupOf(pokemon);
    if (!group) return undefined;
    const visible = group.pokemon.filter((p) => this.filterPokemon(p));
    const index = visible.indexOf(pokemon);
    if (index === -1) return undefined;
    return visible[index + (direction === 'prev' ? -1 : 1)];
  }

  private showPokemon(pokemon: EditTierPokemon): void {
    const group = this.groupOf(pokemon);
    this.selectedPokemonIds.set(new Set([pokemon.id]));
    this.lastSelectedPokemon = group ? { pokemon, tier: group } : null;
    this.host.nativeElement
      .querySelector(`[data-pokemon-id="${CSS.escape(pokemon.id)}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private setBannedAbilities(pokemon: EditTierPokemon, banned: string[]): void {
    pokemon.bannedAbilities = banned.length ? banned : undefined;
    this.markLooseEdit();
  }

  async openBans(): Promise<void> {
    const before = this.listBans();
    const after = await this.dialogs.open<
      TierBansDialogComponent,
      ListBans,
      TierBansDialogData
    >(TierBansDialogComponent, {
      heading: 'Banned Moves and Abilities',
      subheading: 'These apply to every Pokémon on the list.',
      size: 'md',
      data: {
        bans: before,
        ruleset: this.ruleset(),
        pokemon: this.allGroups().flatMap((group) => group.pokemon),
      },
    }).closed;
    if (!after) return;

    const key = ({ moves, abilities }: ListBans) =>
      JSON.stringify([[...moves].sort(), [...abilities].sort()]);
    if (key(before) === key(after)) return;

    this.pushHistory({ moves: [], bans: { before, after } });
    this.applyBans(after);
    this.hasUnsavedChanges.set(true);
  }

  private applyBans(bans: ListBans): void {
    this.listBans.set(bans);
    this.dataService
      .getLearnsets(this.ruleset())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ moves, learnsets }) => {
          const indexes = new Map(moves.map((move, index) => [move.id, index]));
          for (const pokemon of this.allGroups().flatMap((group) => group.pokemon)) {
            const learned = new Set(learnsets[pokemon.id]);
            const shown = new Set(pokemon.banned?.moves);
            const banned = bans.moves.filter(
              (move) =>
                shown.has(move) || learned.has(indexes.get(toBanId(move)) ?? -1),
            );
            pokemon.banned = {
              ...pokemon.banned,
              moves: banned.length ? banned : undefined,
            };
          }
        },
        error: () => undefined,
      });
  }

  private openPokemonDialog(pokemon: EditTierPokemon): Promise<void> {
    this.showPokemon(pokemon);
    return this.dialogs.open<TierPokemonDialogComponent, void, TierPokemonDialogData>(
      TierPokemonDialogComponent,
      {
        heading: pokemon.name,
        size: 'md',
        data: {
          pokemon,
          tiers: this.tiers() ?? [],
          untiered: this.untiered(),
          banned: this.banned(),
          ruleset: this.ruleset(),
          groupOf: (p) => this.groupOf(p),
          neighbor: (p, direction) => this.neighborOf(p, direction),
          show: (p) => this.showPokemon(p),
          moveTo: (p, group) => {
            const from = this.groupOf(p);
            if (!from) return;
            this.movePokemon(p, from, group as EditableTier);
            this.tiers.set([...(this.tiers() ?? [])]);
          },
          listBannedAbilities: this.listBans().abilities,
          setBannedAbilities: (p, banned) => this.setBannedAbilities(p, banned),
          setFormes: (p, formes) => {
            p.formes = formes;
            this.markLooseEdit();
          },
          setNotes: (p, notes) => {
            const next = notes.trim() || undefined;
            if (next === p.notes) return;
            p.notes = next;
            this.markLooseEdit();
          },
        },
      },
    ).closed.then(() => undefined);
  }

  private getPokemonRange(
    start: { pokemon: EditTierPokemon; tier: EditableTier },
    end: { pokemon: EditTierPokemon; tier: EditableTier },
  ): string[] {
    if (start.tier === end.tier) {
      const startIdx = start.tier.pokemon.indexOf(start.pokemon);
      const endIdx = end.tier.pokemon.indexOf(end.pokemon);
      const minIdx = Math.min(startIdx, endIdx);
      const maxIdx = Math.max(startIdx, endIdx);
      return start.tier.pokemon.slice(minIdx, maxIdx + 1).map((p) => p.id);
    }

    return [start.pokemon.id, end.pokemon.id];
  }

  clearSelection(): void {
    this.selectedPokemonIds.set(new Set());
    this.lastSelectedPokemon = null;
  }

  isPokemonSelected(pokemon: EditTierPokemon): boolean {
    return this.selectedPokemonIds().has(pokemon.id);
  }

  moveSelectedToTier(targetTier: EditableTier): void {
    const selectedIds = this.selectedPokemonIds();
    if (selectedIds.size === 0) return;

    const tiers = this.tiers();
    const nullTier = this.untiered();
    if (!tiers) return;

    const bannedTier = this.banned();
    const allTiers = [...tiers];
    if (nullTier) allTiers.push(nullTier);
    if (bannedTier) allTiers.push(bannedTier);
    const sortBy = this.sortBy();

    const moves: MoveRecord[] = [];
    allTiers.forEach((tier) => {
      tier.pokemon.forEach((pokemon, index) => {
        if (selectedIds.has(pokemon.id) && tier !== targetTier) {
          moves.push({
            pokemon,
            fromTier: tier,
            fromIndex: index,
            toTier: targetTier,
          });
        }
      });
    });

    if (moves.length === 0) return;
    this.pushHistory({ moves });

    allTiers.forEach((tier) => {
      tier.pokemon = tier.pokemon.filter((p) => !selectedIds.has(p.id));
    });

    targetTier.pokemon.push(...moves.map((m) => m.pokemon));
    targetTier.pokemon.sort(SORT_MAP[sortBy]);

    this.flashPokemon(moves.map((m) => m.pokemon.id));
    this.clearSelection();
    this.hasUnsavedChanges.set(true);
  }

  moveTier(fromIndex: number, toIndex: number): void {
    if (toIndex < 0 || toIndex >= (this.tiers()?.length ?? 0)) return;
    this.changeTiers((tiers) => {
      tiers.splice(toIndex, 0, ...tiers.splice(fromIndex, 1));
      return tiers;
    });
  }

  moveTierByKey(event: Event, index: number, step: -1 | 1): void {
    event.preventDefault();
    const tier = this.tiers()?.[index];
    if (!tier) return;
    this.moveTier(index, index + step);
    afterNextRender(
      () => {
        const grip = this.host.nativeElement.querySelectorAll<HTMLElement>(
          '.tiers-container .tier__grip',
        )[this.tiers()?.indexOf(tier) ?? -1];
        grip?.focus({ preventScroll: true });
        grip?.closest('.tier')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      },
      { injector: this.injector },
    );
  }

  async addNewTier(position: 'start' | 'end'): Promise<void> {
    const tiers = this.tiers();
    if (!tiers) return;

    const result = await this.openTierDialog('Add Tiers', {
      existing: tiers.map((tier) => tier.name),
    });
    if (!result?.tiers.length) return;

    const added: EditableTier[] = result.tiers.map(({ name, cost }) => ({
      name,
      cost,
      pokemon: [],
    }));
    this.changeTiers((current) =>
      position === 'start' ? [...added, ...current] : [...current, ...added],
    );
  }

  async editTier(tier: EditableTier): Promise<void> {
    const index = this.tiers()?.indexOf(tier) ?? -1;
    if (index === -1) return;

    const result = await this.openTierDialog('Edit Tier', {
      tier,
      existing: (this.tiers() ?? []).filter((other) => other !== tier).map((other) => other.name),
      position: index,
      remove: () => this.deleteTier(tier),
    });
    const [edited] = result?.tiers ?? [];
    if (!edited) return;

    this.changeTiers((tiers) => {
      tier.name = edited.name;
      tier.cost = edited.cost;
      tiers.splice(result?.position ?? index, 0, ...tiers.splice(index, 1));
      return tiers;
    });
  }

  private openTierDialog(
    heading: string,
    data: TierDialogData,
  ): Promise<TierDialogResult | undefined> {
    return this.dialogs.open<
      TierEditDialogComponent,
      TierDialogResult,
      TierDialogData
    >(TierEditDialogComponent, { heading, size: 'sm', data }).closed;
  }

  private async deleteTier(tier: EditableTier): Promise<boolean> {
    if (tier.pokemon.length > 0) {
      const confirmed = await this.dialogs.confirm(`Delete "${tier.name}"?`, {
        message: `Its ${tier.pokemon.length} Pokémon will be removed from the tier list too.`,
        confirmLabel: 'Delete Tier',
        confirmColor: 'danger',
      });
      if (!confirmed) return false;
    }

    this.changeTiers((tiers) => tiers.filter((other) => other !== tier));
    return true;
  }

  readonly sortOptions = SORT_OPTIONS;

  setSortOption(option: SortOption): void {
    if (this.sortBy() === option) return;
    this.sortBy.set(option);
    this.applySort();
  }

  private applySort(): void {
    const compare = SORT_MAP[this.sortBy()];
    this.untiered()?.pokemon.sort(compare);
    this.banned()?.pokemon.sort(compare);
    const tiers = this.tiers();
    if (!tiers) return;
    tiers.forEach((tier) => tier.pokemon.sort(compare));
    this.tiers.set([...tiers]);
  }

  private exportList(): ExportList {
    return {
      name: this.tierListName(),
      ruleset: this.rulesets.label(this.ruleset()),
      tiers: (this.tiers() ?? []).map((tier) => ({
        name: tier.name,
        cost: tier.cost,
        pokemon: tier.pokemon.map(({ id, name }) => ({ id, name })),
      })),
      banned: (this.banned()?.pokemon ?? []).map(({ id, name }) => ({ id, name })),
    };
  }

  exportCsv(): void {
    this.exporter.downloadCsv(this.exportList());
  }

  async exportImage(): Promise<void> {
    try {
      await this.exporter.downloadImage(this.exportList());
    } catch {
      this.toasts.error('Could not draw the tier list image.');
    }
  }

  async openImport(): Promise<void> {
    if (this.hasUnsavedChanges()) {
      const leave = await this.dialogs.confirm('Save before importing?', {
        message: 'Importing starts from the saved list. Unsaved changes here will be lost.',
        confirmLabel: 'Continue Without Saving',
        confirmColor: 'danger',
      });
      if (!leave) return;
      this.hasUnsavedChanges.set(false);
    }
    this.router.navigate([...this.base(), 'import'], {
      queryParams: this.planner?.params,
    });
  }

  openLegality(): void {
    this.dialogs.open(TierListLegalityComponent, {
      heading: 'Legality Check',
      subheading: this.hasUnsavedChanges()
        ? 'Checks the saved list. Save first to include your changes.'
        : `Against ${this.rulesets.label(this.ruleset()) || 'its ruleset'}`,
      size: 'md',
    });
  }

  async updateToLatest(): Promise<void> {
    if (!(await this.gate.update(this.meta, this.unlocked()))) return;
    if (!this.hasUnsavedChanges()) this.loadTierList();
  }

  async share(): Promise<void> {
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
    if (result)
      this.meta.set({
        ...meta,
        ...result,
        official: result.visibility === 'public' && meta.official,
      });
  }

  openSettings(): void {
    this.tierListService
      .getSettings()
      .pipe(first(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (settings) => this.editSettings(settings),
        error: (err) =>
          this.toasts.error(apiErrorMessage(err, 'Could not open the settings.')),
      });
  }

  private async editSettings(settings: TierListSettings): Promise<void> {
    const result = await this.dialogs.open<
      TierListSettingsDialogComponent,
      TierListSettingsResult,
      TierListSettingsDialogData
    >(TierListSettingsDialogComponent, {
      heading: 'Tier List Settings',
      size: 'md',
      data: { ...settings, unlocked: this.unlocked(), meta: this.meta },
    }).closed;

    if (!result) return;
    this.tierListName.set(result.name);
    const rulesChanged =
      result.ruleset !== settings.ruleset || result.format !== settings.format;
    if (rulesChanged) this.unlocked.set(false);
    const meta = this.meta();
    if (meta && result.version === meta.version + 1)
      this.meta.set({ ...meta, version: result.version });
    if (rulesChanged && !this.hasUnsavedChanges()) this.loadTierList();
    else if (rulesChanged)
      this.toasts.show({
        title: 'Ruleset Changed',
        message: 'Save your changes, then reload to see Pokémon from the new ruleset.',
        tone: 'info',
      });
  }

  async unlock(): Promise<void> {
    if (await confirmDraftRulesUnlock(this.dialogs)) this.unlocked.set(true);
  }

  hasTieredPokemon(): boolean {
    return !!this.tiers()?.some((tier) => tier.pokemon.length);
  }

  async useInPlan(): Promise<void> {
    const slug = this.meta()?.slug;
    if (!this.planner || !slug || this.isSaving()) return;
    if (this.hasUnsavedChanges()) await this.saveTierList();
    if (this.hasUnsavedChanges()) return;
    this.planner.finish(slug);
  }

  async saveTierList(): Promise<void> {
    if (this.locked()) {
      await this.unlock();
      if (!this.unlocked()) return;
    }
    this.isSaving.set(true);

    const tiers = this.tiers();
    if (!tiers) {
      this.isSaving.set(false);
      this.toasts.error('No tier data to save');
      return;
    }

    const toPayload = (p: EditTierPokemon): ClientTierPokemon => ({
      id: p.id,
      name: p.name,
      notes: p.notes,
      bannedAbilities: p.bannedAbilities,
      formes: p.formes?.map((forme) => forme.id),
    });
    const payload = {
      tiers: tiers.map((tier) => ({
        id: tier.id,
        name: tier.name,
        cost: tier.cost,
        pokemon: tier.pokemon.map(toPayload),
      })),
      banned: (this.banned()?.pokemon ?? []).map(toPayload),
      bannedMoves: this.listBans().moves,
      bannedAbilities: this.listBans().abilities,
    };

    try {
      const response = await this.gate.save(
        this.meta,
        (shared) =>
          this.tierListService.saveTierListEdit(payload, {
            version: this.meta()?.version,
            ...(this.unlocked() && { unlocked: true }),
            ...(shared && { shared }),
          }),
        {
          changesContent: true,
          unlocked: this.unlocked(),
          onCopied: (copy) => this.tierListName.set(copy.name),
        },
      );
      if (response) this.onSaved(response);
    } catch (err) {
      this.onSaveFailed(err);
    } finally {
      this.isSaving.set(false);
    }
  }

  private onSaved(response: SaveResult): void {
    this.savedEntry = this.currentEntry();
    this.hasLooseEdits = false;
    this.hasUnsavedChanges.set(false);
    this.unlocked.set(false);
    this.meta.update((meta) => meta && { ...meta, version: response.version });
    if (response.merged) this.loadTierList();
    const orphaned = response.orphanedRequirements;
    if (orphaned)
      this.toasts.show({
        title: 'Saved',
        message: `${orphaned} tier requirement${orphaned === 1 ? '' : 's'} pointed at a tier you deleted. Review them in the tournament's settings.`,
        tone: 'warning',
      });
    else if (response.merged)
      this.toasts.success("Saved. Another editor's changes were merged in.");
    else this.toasts.success(response.summary ? `Saved: ${response.summary}` : 'Saved.');
  }

  private onSaveFailed(err: unknown): void {
    const apiError = toApiError(err);
    if (apiError?.code === 'LR-TIER-005') {
      const conflicts = apiError.details?.['conflicts'];
      this.handleStale(Array.isArray(conflicts) ? conflicts.map(String) : []);
      return;
    }
    if (apiError?.code === TIER_LIST_LOCKED_CODE)
      this.meta.update((meta) => meta && { ...meta, locked: true });
    this.toasts.error(apiErrorMessage(err, 'Could not save the tier list.'));
  }

  private async handleStale(conflicts: string[]): Promise<void> {
    const clash = conflicts.length
      ? `You both changed ${conflicts.join(', ')}.`
      : 'They saved after you opened it.';
    const reload = await this.dialogs.confirm('Someone else saved this list', {
      message: `${clash} Reload to see their version, or keep editing and copy your changes over by hand. Your unsaved changes are lost if you reload.`,
      confirmLabel: 'Reload',
      cancelLabel: 'Keep Editing',
      confirmColor: 'danger',
    });
    if (reload) this.loadTierList();
  }

  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasUnsavedChanges()) return true;
    return this.dialogs.confirm('Leave without saving?', {
      message: 'Your tier list changes have not been saved.',
      confirmLabel: 'Leave',
      confirmColor: 'danger',
    });
  }

  isSortingDisabled(_tier: EditableTier): boolean {
    return this.searchText().length > 0;
  }

  filterPokemon(pokemon: EditTierPokemon): boolean {
    return matchesSearchText(pokemon, this.searchText());
  }
}
