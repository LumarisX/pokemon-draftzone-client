import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterRenderEffect,
  computed,
  effect,
  forwardRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  POOLS_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { LeagueNotificationService } from '@pdz/features/league-zone/league-notification.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { formatCountdown } from '@pdz/features/league-zone/league.util';
import {
  CATCH_UP_FAILED_TOAST,
  DRAFT_FAILED_TOAST,
  LOCK_IN_FAILED_TOAST,
  REMOVE_FAILED_TOAST,
  halfwayToast,
  organizerChangeToast,
} from '@pdz/features/league-zone/league-drafting/draft-toasts';
import { DraftPickPanelComponent } from '@pdz/features/league-zone/league-drafting/draft-pick-panel/draft-pick-panel.component';
import {
  DRAFT_PICKER,
  DraftChoice,
  DraftPickMode,
  DraftPicker,
  QueueOption,
} from '@pdz/features/league-zone/league-drafting/draft-picker';
import {
  TierListComponent,
  TierPickPanel,
} from '@pdz/features/tier-lists/tier-list/tier-list.component';
import { DraftedPick } from '@pdz/features/tier-lists/tier-list.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { ChipComponent, ChipTone } from '@pdz/shared/data/chip/chip.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { NumberSuffixPipe } from '@pdz/shared/pipes/number-suffix.pipe';
import { EMPTY, Observable, Subject } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  switchMap,
} from 'rxjs/operators';

type CurrentPick = {
  round: number;
  position: number;
  skipTime?: Date | string;
  turnLength?: number;
};

interface DraftAddedEvent {
  poolSlug: string;
  pick: {
    pokemon?: League.LeaguePokemon;
  };
  team: {
    id: string;
    name: string;
    draft: League.LeaguePokemon[];
  };
  canDraftCounts?: Record<string, number>;
  stuckTeams?: League.StuckTeam[];
}

interface DraftCounterEvent {
  poolSlug: string;
  currentPick: CurrentPick;
  canDraftCounts: Record<string, number>;
  stuckTeams?: League.StuckTeam[];
  nextTeam: string;
}

interface DraftPickUpdatedEvent {
  poolSlug: string;
  round?: number;
  pokemon?: League.LeaguePokemon;
  previous?: League.LeaguePokemon;
  team: {
    id: string;
    name: string;
    draft: League.LeaguePokemon[];
  };
  canDraftCounts?: Record<string, number>;
  stuckTeams?: League.StuckTeam[];
}

type DraftStatus = 'PRE_DRAFT' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';

interface DraftStatusEvent {
  poolSlug: string;
  status: DraftStatus;
  noTimer?: boolean;
  currentPick?: CurrentPick;
}

type DraftDetailsResponse =
  ReturnType<LeagueZoneService['getPoolDetails']> extends Observable<infer T>
    ? T
    : never;

type PickState = 'drafted' | 'hidden' | 'picking' | 'skipped' | 'upcoming';

type PickSlot = {
  round: number;
  number: number;
  team: League.LeagueTeam;
  state: PickState;
  pokemon?: League.LeaguePokemon;
};

type BoardSettings = {
  leagueName: string;
  poolName: string;
  points: number;
  tierRequirements: { tierId: string; tierName: string; required: number }[];
  orderProgression: 'snake' | 'linear';
  sequentialTurns: boolean;
  picksBlind: boolean;
  canSeeAllPicks: boolean;
  allowDuplicates: boolean;
  roundCount: number;
  teamOrder: string[];
};

type DraftPayload = Parameters<LeagueZoneService['draftPokemon']>[1];

type Working = {
  teamId: string;
  drafted: number;
  picks: League.LeaguePokemon[][];
};

const STATUS_LABELS: Record<DraftStatus, string> = {
  PRE_DRAFT: 'Pre-Draft',
  IN_PROGRESS: 'In Progress',
  PAUSED: 'Paused',
  COMPLETED: 'Completed',
};

const STATUS_TONES: Record<DraftStatus, ChipTone> = {
  PRE_DRAFT: 'info',
  IN_PROGRESS: 'success',
  PAUSED: 'warning',
  COMPLETED: 'neutral',
};

const EMPTY_SETTINGS: BoardSettings = {
  leagueName: '',
  poolName: '',
  points: 0,
  tierRequirements: [],
  orderProgression: 'snake',
  sequentialTurns: true,
  picksBlind: false,
  canSeeAllPicks: false,
  allowDuplicates: false,
  roundCount: 0,
  teamOrder: [],
};

const COUNTDOWN_TICK_MS = 1000;

const DRAFT_PANEL: TierPickPanel = {
  label: 'Draft',
  component: DraftPickPanelComponent,
};

function idsOf(pokemon: League.LeaguePokemon[]): string[] {
  return pokemon.map((entry) => entry.id);
}

function sameChoices(
  a: League.LeaguePokemon[] = [],
  b: League.LeaguePokemon[] = [],
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (pokemon, index) =>
        pokemon.id === b[index].id &&
        !!pokemon.addons?.length === !!b[index].addons?.length,
    )
  );
}

function sameQueue(
  a: League.LeaguePokemon[][],
  b: League.LeaguePokemon[][],
): boolean {
  return Array.from({ length: Math.max(a.length, b.length) }).every(
    (_, slot) => sameChoices(a[slot], b[slot]),
  );
}

function costOf(pokemon: League.LeaguePokemon[]): number {
  return pokemon.reduce((points, entry) => points + (entry.cost ?? 0), 0);
}

function shiftQueue(
  picks: League.LeaguePokemon[][],
  by: number,
): League.LeaguePokemon[][] {
  if (by >= 0) return picks.slice(by);
  return [...Array.from({ length: -by }, () => []), ...picks];
}

function toChoice(pokemon: DraftChoice, cost: number): League.LeaguePokemon {
  return {
    id: pokemon.id,
    name: pokemon.name,
    tier: pokemon.tier,
    cost,
    addons: pokemon.addons,
  };
}

@Component({
  selector: 'pdz-league-drafting',
  imports: [
    TierListComponent,
    SpriteComponent,
    IconComponent,
    NumberSuffixPipe,
    SkeletonLayoutComponent,
    RouterLink,
    PokemonComponent,
    ButtonComponent,
    CardComponent,
    ChipComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    PageComponent,
    PageHeaderComponent,
    EmptyStateComponent,
    MeterComponent,
    CdkDropList,
    CdkDropListGroup,
    CdkDrag,
    CdkDragHandle,
  ],
  providers: [
    {
      provide: DRAFT_PICKER,
      useExisting: forwardRef(() => LeagueDraftComponent),
    },
  ],
  templateUrl: './league-drafting.component.html',
  styleUrl: './league-drafting.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueDraftComponent
  implements GuardsUnsavedChanges, DraftPicker
{
  private notificationService = inject(LeagueNotificationService);
  private eventStream = inject(EventStreamService);
  private leagueService = inject(LeagueZoneService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private dialog = inject(DialogService);
  private zone = inject(NgZone);

  private reload$ = new Subject<'load' | 'catch-up'>();
  private scrolledPick: string | null = null;
  private following = true;
  private remindedTurn: string | null = null;

  private readonly ticker =
    viewChild<ElementRef<HTMLOListElement>>('ticker');
  readonly nowInView = signal(true);

  private readonly tournamentLink = [
    '/',
    LEAGUE_ZONE_PATH,
    this.leagueService.leagueSlug() ?? '',
    TOURNAMENTS_PATH,
    this.leagueService.tournamentSlug() ?? '',
  ];
  readonly plannerLink = [...this.tournamentLink, PLANNER_PATH];
  readonly poolsLink = signal<string[] | undefined>(undefined);

  readonly isLoading = signal(true);
  readonly loadFailed = signal(false);
  readonly isSubmitting = signal(false);

  readonly settings = signal<BoardSettings>(EMPTY_SETTINGS);
  readonly status = signal<DraftStatus>('IN_PROGRESS');
  readonly noTimer = signal(false);
  readonly currentPick = signal<CurrentPick | undefined>(undefined);
  readonly teams = signal<League.LeagueTeam[]>([]);
  readonly canDraftCounts = signal<Record<string, number>>({});
  readonly stuckTeams = signal<League.StuckTeam[]>([]);

  private readonly draftStart = signal<Date | undefined>(undefined);
  private readonly selectedTeamId = signal<string | null>(null);
  private readonly working = signal<Working | null>(null);
  private readonly now = signal(Date.now());

  readonly teamsById = computed(
    () => new Map(this.teams().map((team) => [team.id, team])),
  );

  private readonly savedTeam = computed<League.LeagueTeam | undefined>(() => {
    const id = this.selectedTeamId();
    return (id ? this.teamsById().get(id) : undefined) ?? this.teams()[0];
  });

  readonly selectedTeam = computed<League.LeagueTeam | undefined>(() => {
    const team = this.savedTeam();
    const working = this.working();
    if (!team || working?.teamId !== team.id) return team;
    return { ...team, picks: working.picks };
  });

  readonly changedSlots = computed(() => {
    const team = this.savedTeam();
    const working = this.working();
    if (!team || working?.teamId !== team.id) return new Set<number>();
    const length = Math.max(working.picks.length, team.picks.length);
    return new Set(
      Array.from({ length }, (_, slot) => slot).filter(
        (slot) => !sameChoices(working.picks[slot], team.picks[slot]),
      ),
    );
  });

  readonly hasPendingChanges = computed(() => this.changedSlots().size > 0);

  readonly turnIsClose = computed(() => {
    const until = this.picksUntilMine();
    return this.onTheClock() || (until !== null && until <= 2);
  });

  readonly drafted = computed<DraftedPick[]>(() => {
    const picksOf = (team: League.LeagueTeam): DraftedPick[] =>
      team.draft.map((pokemon) => ({
        pokemonId: pokemon.id,
        teamId: team.id,
        teamName: team.name,
        teamLogo: team.logo,
      }));
    if (this.settings().allowDuplicates) {
      const saved = this.savedTeam();
      return saved ? picksOf(saved) : [];
    }
    return this.teams().flatMap(picksOf);
  });

  readonly draftRounds = computed<League.LeagueTeam[][]>(() => {
    const { teamOrder, roundCount, orderProgression } = this.settings();
    const byId = this.teamsById();
    const ordered = teamOrder
      .map((teamId) => byId.get(teamId))
      .filter((team): team is League.LeagueTeam => team !== undefined);
    return Array.from({ length: roundCount }, (_, index) =>
      orderProgression === 'snake' && index % 2 === 1
        ? [...ordered].reverse()
        : ordered,
    );
  });

  readonly draftHelp = computed(() => {
    const { sequentialTurns, points, tierRequirements } = this.settings();
    const limits =
      points || tierRequirements.length
        ? ['Every roster has to fit the points budget and fill the required tiers.']
        : [];
    return sequentialTurns
      ? [
          'Teams draft one Pokémon per turn, in the order shown, until every roster is full.',
          'On your turn, Draft takes the Pokémon right away.',
          'Queue picks for later turns, with backups in case someone takes your first choice. When your turn comes, the first one still available is drafted for you, but only from picks you lock in.',
          ...limits,
        ]
      : [
          'Draft any time until the draft closes; there are no turns.',
          'Draft takes the Pokémon right away.',
          ...limits,
        ];
  });

  readonly pickRounds = computed<PickSlot[][]>(() =>
    this.draftRounds().map((round, roundIndex) =>
      round.map((team, position) => ({
        round: roundIndex,
        number: roundIndex * round.length + position + 1,
        team,
        state: this.pickState(team, roundIndex, position),
        pokemon: team.draft[roundIndex],
      })),
    ),
  );

  private readonly pickSlots = computed(() => this.pickRounds().flat());

  readonly picksUntilMine = computed(() => {
    if (!this.isInProgress()) return null;
    const slots = this.pickSlots();
    const now = slots.findIndex((slot) => slot.state === 'picking');
    if (now < 0 || slots[now].team.isCoach) return null;
    const next = slots.findIndex(
      (slot, index) =>
        index > now && slot.team.isCoach && slot.state === 'upcoming',
    );
    return next < 0 ? null : next - now;
  });

  private readonly currentPickingTeam = computed(() => {
    const pick = this.currentPick();
    if (!pick) return undefined;
    return this.draftRounds()[pick.round]?.[pick.position];
  });

  readonly isInProgress = computed(() => this.status() === 'IN_PROGRESS');

  readonly isPreDraft = computed(
    () => !['IN_PROGRESS', 'PAUSED', 'COMPLETED'].includes(this.status()),
  );

  readonly skipTimeDisplay = computed(() => {
    const skipTime = this.currentPick()?.skipTime;
    if (!skipTime) return null;
    return formatCountdown(
      Math.max(0, new Date(skipTime).getTime() - this.now()),
    );
  });

  private readonly msUntilDraftStart = computed(() => {
    const start = this.draftStart();
    if (!this.isPreDraft() || !start) return null;
    return start.getTime() - this.now();
  });

  readonly statusLabel = computed(() => {
    const untilStart = this.msUntilDraftStart();
    if (untilStart !== null && untilStart > 0)
      return `Starting in ${formatCountdown(untilStart)}`;
    if (untilStart !== null) return 'Waiting to Start';
    return STATUS_LABELS[this.status()] ?? this.status();
  });

  readonly statusTone = computed<ChipTone>(
    () => STATUS_TONES[this.status()] ?? 'neutral',
  );

  readonly teamSwitchLocked = computed(() => {
    const { picksBlind, canSeeAllPicks } = this.settings();
    return picksBlind && !canSeeAllPicks;
  });

  readonly onTheClock = computed(
    () => this.isInProgress() && !!this.currentPickingTeam()?.isCoach,
  );

  readonly myStuckReason = computed(() => {
    const mine = new Set(
      this.teams()
        .filter((team) => team.isCoach)
        .map((team) => team.id),
    );
    return (
      this.stuckTeams().find((entry) => mine.has(entry.teamId))?.reason ?? null
    );
  });

  readonly clockIsStuck = computed(() => {
    const team = this.currentPickingTeam();
    return (
      this.isInProgress() &&
      !!team &&
      this.stuckTeams().some((entry) => entry.teamId === team.id)
    );
  });

  readonly waitingOnOwedPicks = computed(() => {
    const { roundCount, sequentialTurns } = this.settings();
    const pick = this.currentPick();
    return (
      this.isInProgress() &&
      sequentialTurns &&
      roundCount > 0 &&
      !!pick &&
      pick.round >= roundCount
    );
  });

  readonly myOwedPicks = computed(() => {
    const counts = this.canDraftCounts();
    return this.teams()
      .filter((team) => team.isCoach)
      .reduce((sum, team) => sum + (counts[team.id] ?? 0), 0);
  });

  readonly draftableCount = computed(() => {
    const team = this.savedTeam();
    if (!team?.isCoach) return 0;
    return this.canDraftCounts()[team.id] ?? 0;
  });

  readonly canDraft = computed(
    () => this.isInProgress() && this.draftableCount() > 0,
  );

  readonly unmetTierRequirements = computed(() => {
    const requirements = this.settings().tierRequirements;
    const team = this.selectedTeam();
    if (!requirements.length || !team) return [];
    const counts = new Map<string, number>();
    for (const pokemon of team.draft)
      counts.set(pokemon.tier, (counts.get(pokemon.tier) ?? 0) + 1);
    return requirements
      .map((requirement) => ({
        tierName: requirement.tierName,
        have: counts.get(requirement.tierName) ?? 0,
        required: requirement.required,
      }))
      .filter((requirement) => requirement.have < requirement.required);
  });

  readonly isRosterValid = computed(() => {
    const points = this.settings().points;
    return !points || (this.selectedTeam()?.pointTotal ?? 0) <= points;
  });

  readonly pickMode = computed<DraftPickMode>(() => {
    const team = this.savedTeam();
    if (!this.isInProgress() || !team?.isCoach) return null;
    if (this.canDraft()) return 'draft';
    return this.settings().sequentialTurns && team.picks.length
      ? 'queue'
      : null;
  });

  readonly pickPanel = computed(() => (this.pickMode() ? DRAFT_PANEL : null));

  readonly queueOptions = computed<QueueOption[]>(() => {
    const team = this.selectedTeam();
    if (!team) return [];
    const rounds = this.pickRounds();
    const now = this.pickSlots().find((slot) => slot.state === 'picking');
    return team.picks.map((choices, slot) => {
      const round = team.draft.length + slot;
      const pickNumber =
        rounds[round]?.find((pick) => pick.team.id === team.id)?.number ?? 0;
      return {
        slot,
        round,
        pickNumber,
        picksAway:
          now && pickNumber > now.number ? pickNumber - now.number : null,
        choices,
      };
    });
  });

  readonly pointsLeft = computed(() => {
    const points = this.settings().points;
    return points ? points - (this.savedTeam()?.pointTotal ?? 0) : null;
  });

  readonly takenIds = computed<ReadonlySet<string>>(
    () => new Set(this.drafted().map((pick) => pick.pokemonId)),
  );

  private readonly clockRunning = computed(
    () =>
      (this.isInProgress() &&
        !this.noTimer() &&
        !!this.currentPick()?.skipTime) ||
      (this.isPreDraft() && !!this.draftStart()),
  );

  constructor() {
    effect((onCleanup) => {
      if (!this.clockRunning()) return;
      this.now.set(Date.now());
      const id = setInterval(() => this.now.set(Date.now()), COUNTDOWN_TICK_MS);
      onCleanup(() => clearInterval(id));
    });

    effect((onCleanup) => {
      const pick = this.currentPick();
      if (
        !this.onTheClock() ||
        this.noTimer() ||
        !pick?.skipTime ||
        !pick.turnLength
      )
        return;
      const deadline = new Date(pick.skipTime).getTime();
      const turn = `${pick.round}:${pick.position}:${deadline}`;
      if (this.remindedTurn === turn) return;
      const delay = deadline - (pick.turnLength * 1000) / 2 - Date.now();
      if (delay <= 0) return;
      const id = setTimeout(() => {
        this.remindedTurn = turn;
        this.notificationService.show(
          halfwayToast(deadline - Date.now()),
          'warning',
        );
      }, delay);
      onCleanup(() => clearTimeout(id));
    });

    afterRenderEffect(() => {
      const container = this.ticker()?.nativeElement;
      const pick = this.currentPick();
      if (!container || !pick) return;
      const key = `${pick.round}:${pick.position}`;
      if (key === this.scrolledPick) return;
      if (this.scrolledPick !== null && !this.following) {
        this.scrolledPick = key;
        return;
      }
      if (this.scrollTickerToNow(this.scrolledPick !== null))
        this.scrolledPick = key;
    });

    afterRenderEffect((onCleanup) => {
      const container = this.ticker()?.nativeElement;
      this.currentPick();
      const target = container?.querySelector('[data-now]');
      if (
        !container ||
        !target ||
        typeof IntersectionObserver === 'undefined'
      ) {
        this.nowInView.set(true);
        return;
      }
      const observer = new IntersectionObserver(
        ([entry]) => this.nowInView.set(entry.isIntersecting),
        { root: container, threshold: 0.6 },
      );
      observer.observe(target);
      onCleanup(() => observer.disconnect());
    });

    afterRenderEffect((onCleanup) => {
      const container = this.ticker()?.nativeElement;
      if (!container) return;
      let userScrolling = false;
      let settle: ReturnType<typeof setTimeout> | undefined;
      const markUser = (event: Event) => {
        if (event.type === 'pointerdown' && event.target !== container) return;
        userScrolling = true;
      };
      const onScroll = () => {
        if (!userScrolling) return;
        clearTimeout(settle);
        settle = setTimeout(() => {
          userScrolling = false;
          this.following = this.nowVisible(container);
        }, 150);
      };
      const onWheel = (event: WheelEvent) => {
        userScrolling = true;
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
        const max = container.scrollWidth - container.clientWidth;
        if (
          max <= 0 ||
          (step < 0 && container.scrollLeft <= 0) ||
          (step > 0 && container.scrollLeft >= max - 1)
        )
          return;
        event.preventDefault();
        container.scrollLeft += step;
      };
      const userEvents = ['pointerdown', 'touchstart', 'keydown'] as const;
      this.zone.runOutsideAngular(() => {
        container.addEventListener('wheel', onWheel, { passive: false });
        container.addEventListener('scroll', onScroll, { passive: true });
        for (const type of userEvents)
          container.addEventListener(type, markUser, { passive: true });
      });
      onCleanup(() => {
        clearTimeout(settle);
        container.removeEventListener('wheel', onWheel);
        container.removeEventListener('scroll', onScroll);
        for (const type of userEvents)
          container.removeEventListener(type, markUser);
      });
    });

    this.leagueService
      .getLeagueInfo()
      .pipe(takeUntilDestroyed())
      .subscribe((info) => {
        this.draftStart.set(
          info.draftStart ? new Date(info.draftStart) : undefined,
        );
        this.poolsLink.set(
          info.pools.length > 1
            ? [...this.tournamentLink, POOLS_PATH]
            : undefined,
        );
      });

    this.watchDraftDetails();
    this.watchDraftEvents();
  }

  hiddenPickAt(team: League.LeagueTeam, round: number): boolean {
    return !!team.picksHidden && round < (team.pickCount ?? 0);
  }

  isPicking(roundIndex: number, position: number): boolean {
    const pick = this.currentPick();
    return !!pick && pick.round === roundIndex && pick.position === position;
  }

  pickState(
    team: League.LeagueTeam,
    roundIndex: number,
    position: number,
  ): PickState {
    if (team.draft[roundIndex]) return 'drafted';
    if (this.hiddenPickAt(team, roundIndex)) return 'hidden';
    if (this.isPicking(roundIndex, position)) return 'picking';
    const pick = this.currentPick();
    if (
      pick &&
      (pick.round > roundIndex ||
        (pick.round === roundIndex && pick.position > position))
    )
      return 'skipped';
    return 'upcoming';
  }

  selectTeam(team: League.LeagueTeam): void {
    this.selectedTeamId.set(team.id);
    this.working.set(null);
  }

  async viewTeam(team: League.LeagueTeam): Promise<void> {
    if (this.teamSwitchLocked() || team.id === this.savedTeam()?.id) return;
    if (this.hasPendingChanges()) {
      const discard = await this.dialog.confirm('Discard queue changes?', {
        message: `Viewing ${team.name} drops the queue changes you haven't locked in.`,
        confirmLabel: 'Discard Changes',
        confirmColor: 'danger',
      });
      if (!discard) return;
    }
    this.selectTeam(team);
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.hasPendingChanges()) return true;
    return this.dialog.confirm('Leave without locking in?', {
      message: 'Auto-pick keeps using your last locked-in queue.',
      confirmLabel: 'Discard Changes',
      confirmColor: 'danger',
    });
  }

  pickLabel(slot: PickSlot): string {
    const detail = {
      drafted: slot.pokemon?.name ?? '',
      hidden: 'hidden',
      picking: 'picking now',
      skipped: 'skipped',
      upcoming: 'upcoming',
    }[slot.state];
    return `Round ${slot.round + 1}, pick ${slot.number}: ${slot.team.name}, ${detail}`;
  }

  jumpToNow(): void {
    this.following = true;
    this.scrollTickerToNow(true);
  }

  private nowVisible(container: HTMLElement): boolean {
    const target = container.querySelector<HTMLElement>('[data-now]');
    if (!target) return true;
    const view = container.getBoundingClientRect();
    const pick = target.getBoundingClientRect();
    const shown =
      Math.min(pick.right, view.right) - Math.max(pick.left, view.left);
    return shown >= pick.width / 2;
  }

  private scrollTickerToNow(animate: boolean): boolean {
    const container = this.ticker()?.nativeElement;
    const target = container?.querySelector<HTMLElement>('[data-now]');
    if (!container || !target) return false;
    const smooth =
      animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({
      left:
        container.scrollLeft +
        target.getBoundingClientRect().left -
        container.getBoundingClientRect().left -
        container.clientWidth / 3,
      behavior: smooth ? 'smooth' : 'auto',
    });
    return true;
  }

  loadDraftDetails(): void {
    this.loadFailed.set(false);
    this.reload$.next('load');
  }

  private applyDraftDetails(data: DraftDetailsResponse): void {
    this.settings.set({
      leagueName: data.leagueName,
      poolName: data.poolName,
      points: data.points,
      tierRequirements: data.tierRequirements ?? [],
      orderProgression: data.orderProgression,
      sequentialTurns: data.sequentialTurns,
      picksBlind: data.picksBlind,
      canSeeAllPicks: data.canSeeAllPicks,
      allowDuplicates: data.allowDuplicates,
      roundCount: data.rounds,
      teamOrder: data.teamOrder,
    });
    this.teams.set(data.teams);
    this.currentPick.set(data.currentPick);
    this.canDraftCounts.set(data.canDraftCounts ?? {});
    this.stuckTeams.set(data.stuckTeams ?? []);
    this.noTimer.set(data.noTimer);
    this.status.set(data.status);
    const selected = this.selectedTeamId();
    if (!selected || !this.teamsById().has(selected))
      this.selectedTeamId.set(
        (data.teams.find((team) => team.isCoach) ?? data.teams[0])?.id ?? null,
      );
  }

  private watchDraftDetails(): void {
    this.reload$
      .pipe(
        switchMap((reason) =>
          this.leagueService.getPoolDetails().pipe(
            catchError((err) => {
              if (reason === 'load') this.loadFailed.set(true);
              else
                this.notificationService.show(
                  apiErrorMessage(err, CATCH_UP_FAILED_TOAST),
                  'error',
                );
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        this.applyDraftDetails(data);
        this.rebaseWorking();
        this.isLoading.set(false);
      });

    this.eventStream
      .reconnected()
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (this.loadFailed()) this.loadDraftDetails();
        else if (!this.isLoading()) this.reload$.next('catch-up');
      });

    this.route.paramMap
      .pipe(
        map((params) => params.get('poolSlug')),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.resetBoard();
        this.loadDraftDetails();
      });
  }

  private resetBoard(): void {
    this.isLoading.set(true);
    this.teams.set([]);
    this.selectedTeamId.set(null);
    this.working.set(null);
    this.currentPick.set(undefined);
    this.scrolledPick = null;
    this.following = true;
    this.remindedTurn = null;
  }

  private takenElsewhere(teamId: string): Set<string> {
    if (this.settings().allowDuplicates) return new Set();
    return new Set(
      this.teams()
        .filter((team) => team.id !== teamId)
        .flatMap((team) => idsOf(team.draft)),
    );
  }

  private rebaseWorking(): void {
    const working = this.working();
    if (!working || this.isSubmitting()) return;
    const team = this.teamsById().get(working.teamId);
    if (!team) {
      this.working.set(null);
      return;
    }
    const taken = this.takenElsewhere(team.id);
    const owned = new Set(idsOf(team.draft));
    const picks = shiftQueue(
      working.picks,
      team.draft.length - working.drafted,
    ).map((slot) =>
      slot.filter((pokemon) => !taken.has(pokemon.id) && !owned.has(pokemon.id)),
    );
    if (sameQueue(picks, team.picks)) {
      this.working.set(null);
      return;
    }
    this.working.set({ ...working, drafted: team.draft.length, picks });
  }

  private edit(
    change: (picks: League.LeaguePokemon[][]) => League.LeaguePokemon[][],
  ): void {
    const team = this.savedTeam();
    if (!team) return;
    const current = this.working();
    const base = current?.teamId === team.id ? current.picks : team.picks;
    const picks = change(base);
    this.working.set(
      sameQueue(picks, team.picks)
        ? null
        : { teamId: team.id, drafted: team.draft.length, picks },
    );
  }

  private on<T>(event: string): Observable<T> {
    return this.eventStream
      .on<T>(event)
      .pipe(takeUntilDestroyed(this.destroyRef));
  }

  private forThisPool<T extends { poolSlug: string }>(
    event: string,
    handle: (data: T) => void,
  ): void {
    this.on<T>(event).subscribe((data) => {
      if (this.leagueService.poolSlug() === data.poolSlug) handle(data);
    });
  }

  private watchDraftEvents(): void {
    this.forThisPool<DraftAddedEvent>('league.draft.added', (data) => {
      const pokemon = data.pick.pokemon;
      const allowDuplicates = this.settings().allowDuplicates;
      this.teams.update((teams) =>
        teams.map((team) => {
          let next = team;
          if (team.id === data.team.id)
            next = {
              ...team,
              draft: pokemon ? data.team.draft : team.draft,
              pointTotal: pokemon ? costOf(data.team.draft) : team.pointTotal,
              pickCount: (team.pickCount ?? team.draft.length) + 1,
              picks: team.picks.slice(1),
            };
          if (pokemon && !allowDuplicates)
            next = {
              ...next,
              picks: next.picks.map((round) =>
                round.filter((pick) => pick.id !== pokemon.id),
              ),
            };
          return next;
        }),
      );
      this.canDraftCounts.set(data.canDraftCounts ?? {});
      this.stuckTeams.set(data.stuckTeams ?? []);
      this.rebaseWorking();
    });

    this.forThisPool<DraftPickUpdatedEvent>('league.draft.updated', (data) => {
      const pokemon = data.pokemon;
      const allowDuplicates = this.settings().allowDuplicates;
      const message = organizerChangeToast({
        teamName: data.team.name,
        round: data.round,
        pokemon: data.pokemon,
        previous: data.previous,
        picksHidden: this.teamsById().get(data.team.id)?.picksHidden,
      });
      this.teams.update((teams) =>
        teams.map((team) => {
          let next = team;
          if (team.id === data.team.id)
            next = {
              ...team,
              draft: data.team.draft,
              pointTotal: costOf(data.team.draft),
            };
          if (pokemon && !allowDuplicates)
            next = {
              ...next,
              picks: next.picks.map((round) =>
                round.filter((pick) => pick.id !== pokemon.id),
              ),
            };
          return next;
        }),
      );
      this.canDraftCounts.set(data.canDraftCounts ?? {});
      this.stuckTeams.set(data.stuckTeams ?? []);
      this.notificationService.show(message, pokemon ? 'info' : 'warning');
      this.rebaseWorking();
    });

    this.forThisPool<DraftCounterEvent>('league.draft.counter', (data) => {
      this.currentPick.set(data.currentPick);
      this.canDraftCounts.set(data.canDraftCounts ?? {});
      this.stuckTeams.set(data.stuckTeams ?? []);
    });

    this.forThisPool<DraftStatusEvent>('league.draft.status', (data) => {
      this.status.set(data.status);
      this.currentPick.set(data.currentPick);
      if (data.noTimer !== undefined) this.noTimer.set(data.noTimer);
      if (data.status === 'COMPLETED' && this.settings().picksBlind)
        this.loadDraftDetails();
    });

    this.forThisPool<{ poolSlug: string }>('league.draft.completed', () => {
      this.status.set('COMPLETED');
      if (this.settings().picksBlind) this.loadDraftDetails();
    });
  }

  dropChoice(event: CdkDragDrop<number>): void {
    this.moveChoice(
      event.previousContainer.data,
      event.previousIndex,
      event.container.data,
      event.currentIndex,
    );
  }

  moveChoice(
    fromSlot: number,
    fromIndex: number,
    toSlot: number,
    toIndex: number,
  ): void {
    if (fromSlot === toSlot && fromIndex === toIndex) return;
    this.edit((picks) => {
      const moved = picks[fromSlot]?.[fromIndex];
      if (!moved) return picks;
      if (
        fromSlot !== toSlot &&
        picks[toSlot]?.some((pokemon) => pokemon.id === moved.id)
      )
        return picks;
      const next = picks.map((choices) => [...choices]);
      next[fromSlot].splice(fromIndex, 1);
      next[toSlot].splice(toIndex, 0, moved);
      return next;
    });
  }

  deleteChoice(slot: number, choice: number): void {
    this.edit((picks) =>
      picks.map((choices, index) =>
        index === slot ? choices.filter((_, i) => i !== choice) : choices,
      ),
    );
  }

  queue(pokemon: DraftChoice, slot: number): void {
    if (pokemon.cost == null) return;
    const choice = toChoice(pokemon, pokemon.cost);
    this.edit((picks) =>
      picks.map((choices, index) =>
        index === slot && !choices.some((entry) => entry.id === choice.id)
          ? [...choices, choice]
          : choices,
      ),
    );
  }

  unqueue(pokemonId: string, slot: number): void {
    this.edit((picks) =>
      picks.map((choices, index) =>
        index === slot
          ? choices.filter((entry) => entry.id !== pokemonId)
          : choices,
      ),
    );
  }

  draft(pokemon: DraftChoice): void {
    const team = this.savedTeam();
    if (!team || pokemon.cost == null || this.isSubmitting()) return;
    this.submit(
      team.id,
      { add: [{ pokemonId: pokemon.id, addons: pokemon.addons }] },
      DRAFT_FAILED_TOAST,
    );
  }

  async removeDraftedPokemon(pokemon: League.LeaguePokemon): Promise<void> {
    const team = this.savedTeam();
    if (!team || this.isSubmitting()) return;
    const remove = await this.dialog.confirm(`Remove ${pokemon.name}?`, {
      message: 'It goes back into the pool for anyone to draft.',
      confirmLabel: 'Remove',
      confirmColor: 'danger',
    });
    if (remove)
      this.submit(team.id, { remove: [pokemon.id] }, REMOVE_FAILED_TOAST);
  }

  lockIn(): void {
    const team = this.selectedTeam();
    if (!team || !this.hasPendingChanges() || this.isSubmitting()) return;
    const picks = team.picks.map((choices) =>
      choices.map((pick) => ({ pokemonId: pick.id, addons: pick.addons })),
    );
    this.submit(team.id, { picks }, LOCK_IN_FAILED_TOAST, true);
  }

  discardChanges(): void {
    this.working.set(null);
  }

  private submit(
    teamId: string,
    payload: DraftPayload,
    failure: string,
    replacesQueue = false,
  ): void {
    this.isSubmitting.set(true);
    this.leagueService
      .draftPokemon(teamId, payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isSubmitting.set(false);
          this.rebaseWorking();
        }),
      )
      .subscribe({
        next: (data) => {
          if (replacesQueue) this.working.set(null);
          this.applyDraftDetails(data);
        },
        error: (err) =>
          this.notificationService.show(apiErrorMessage(err, failure), 'error'),
      });
  }
}
