import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  POOLS_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { LeagueNotificationService } from '@pdz/features/league-zone/league-notification.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { formatCountdown } from '@pdz/features/league-zone/league.util';
import {
  CATCH_UP_FAILED_TOAST,
  ROSTER_RESET_TOAST,
  SAVE_FAILED_TOAST,
  halfwayToast,
  organizerChangeToast,
} from '@pdz/features/league-zone/league-drafting/draft-toasts';
import { TierListComponent } from '@pdz/features/tier-lists/tier-list/tier-list.component';
import { DraftedPick } from '@pdz/features/tier-lists/tier-list.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ChipComponent, ChipTone } from '@pdz/shared/data/chip/chip.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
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

type DraftChoice = {
  id: string;
  name: string;
  addons?: string[];
  tier: string;
  cost?: number;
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

type Working = {
  teamId: string;
  base: string[];
  draft: League.LeaguePokemon[];
  picks: League.LeaguePokemon[][];
  queueEdited: boolean;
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

function idsOf(pokemon: League.LeaguePokemon[]): string[] {
  return pokemon.map((entry) => entry.id);
}

function sameIdSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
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
  ],
  templateUrl: './league-drafting.component.html',
  styleUrl: './league-drafting.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueDraftComponent {
  private notificationService = inject(LeagueNotificationService);
  private eventStream = inject(EventStreamService);
  private leagueService = inject(LeagueZoneService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);

  private reload$ = new Subject<'load' | 'catch-up'>();
  private scrolledRound: number | null = null;
  private remindedTurn: string | null = null;

  private readonly draftRoundsContainer =
    viewChild<ElementRef<HTMLDivElement>>('draftRoundsContainer');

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
  readonly selectedPick = signal(0);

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
    return {
      ...team,
      draft: working.draft,
      picks: working.picks,
      pointTotal: costOf(working.draft),
    };
  });

  readonly pendingPokemonIds = computed(() => {
    const saved = new Set(idsOf(this.savedTeam()?.draft ?? []));
    return new Set(
      idsOf(this.selectedTeam()?.draft ?? []).filter((id) => !saved.has(id)),
    );
  });

  readonly hasPendingChanges = computed(() => {
    const team = this.savedTeam();
    const working = this.working();
    if (!team || working?.teamId !== team.id) return false;
    return (
      working.queueEdited || !sameIdSet(idsOf(working.draft), idsOf(team.draft))
    );
  });

  readonly drafted = computed<DraftedPick[]>(() => {
    const picksOf = (team: League.LeagueTeam): DraftedPick[] =>
      team.draft.map((pokemon) => ({
        pokemonId: pokemon.id,
        teamId: team.id,
        teamName: team.name,
        teamLogo: team.logo,
      }));
    const selected = this.selectedTeam();
    if (this.settings().allowDuplicates)
      return selected ? picksOf(selected) : [];
    return this.teams().flatMap((team) =>
      picksOf(team.id === selected?.id ? selected : team),
    );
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
    const team = this.selectedTeam();
    const saved = this.savedTeam();
    if (!team?.isCoach || !saved) return 0;
    const serverCount = this.canDraftCounts()[team.id] ?? 0;
    const savedIds = new Set(idsOf(saved.draft));
    const currentIds = new Set(idsOf(team.draft));
    const adds = team.draft.filter((p) => !savedIds.has(p.id)).length;
    const removes = saved.draft.filter((p) => !currentIds.has(p.id)).length;
    return Math.max(0, serverCount - adds + removes);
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

  readonly canSave = computed(
    () =>
      this.hasPendingChanges() && !this.isSubmitting() && this.isRosterValid(),
  );

  readonly buttonText = computed(() =>
    this.pickButtonLabel('Add to Roster', 'Add to Picks'),
  );

  readonly altButtonText = computed(() =>
    this.pickButtonLabel('Draft Tera Captain', 'Add as Tera Captain'),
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
      const container = this.draftRoundsContainer()?.nativeElement;
      const round = this.currentPick()?.round;
      if (!container || round === undefined || round === this.scrolledRound)
        return;
      const target = container.querySelector<HTMLElement>(
        `[data-round-index="${Math.max(round, 0)}"]`,
      );
      if (!target) return;
      const smooth =
        this.scrolledRound !== null &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      container.scrollTo({
        top:
          container.scrollTop +
          target.getBoundingClientRect().top -
          container.getBoundingClientRect().top,
        behavior: smooth ? 'smooth' : 'auto',
      });
      this.scrolledRound = round;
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
  ): 'drafted' | 'hidden' | 'picking' | 'skipped' | 'upcoming' {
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
    this.selectedPick.set(0);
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
    this.selectedPick.set(0);
    this.currentPick.set(undefined);
    this.scrolledRound = null;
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
    const savedIds = idsOf(team.draft);
    const workingIds = idsOf(working.draft);
    const rosterEdited = !sameIdSet(workingIds, working.base);
    const rosterMoved = !sameIdSet(savedIds, working.base);
    const landed = sameIdSet(workingIds, savedIds);
    if (rosterMoved && rosterEdited && !landed) {
      this.working.set(null);
      this.notificationService.show(ROSTER_RESET_TOAST, 'warning');
      return;
    }
    const taken = this.takenElsewhere(team.id);
    const draft = rosterMoved
      ? team.draft
      : working.draft.filter(
          (pokemon) => savedIds.includes(pokemon.id) || !taken.has(pokemon.id),
        );
    if (!working.queueEdited && sameIdSet(idsOf(draft), savedIds)) {
      this.working.set(null);
      return;
    }
    const picks = shiftQueue(
      working.picks,
      draft.length - working.draft.length,
    ).map((round) => round.filter((pokemon) => !taken.has(pokemon.id)));
    this.working.set({ ...working, base: savedIds, draft, picks });
  }

  private edit(change: (working: Working) => Working): void {
    const team = this.savedTeam();
    if (!team) return;
    const current = this.working();
    this.working.set(
      change(
        current?.teamId === team.id
          ? current
          : {
              teamId: team.id,
              base: idsOf(team.draft),
              draft: team.draft,
              picks: team.picks,
              queueEdited: false,
            },
      ),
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

  moveUp(roundIndex: number, index: number): void {
    if (!index) return;
    this.edit((working) => ({
      ...working,
      queueEdited: true,
      picks: working.picks.map((round, i) => {
        if (i !== roundIndex || index >= round.length) return round;
        const next = [...round];
        [next[index - 1], next[index]] = [next[index], next[index - 1]];
        return next;
      }),
    }));
  }

  deleteChoice(roundIndex: number, index: number): void {
    this.edit((working) => ({
      ...working,
      queueEdited: true,
      picks: working.picks.map((round, i) =>
        i === roundIndex ? round.filter((_, j) => j !== index) : round,
      ),
    }));
  }

  pokemonSelected(pokemon: DraftChoice): void {
    if (!this.settings().sequentialTurns) {
      if (this.canDraft()) this.draftPokemon(pokemon);
      return;
    }
    if (this.canDraft() && !this.selectedPick()) this.draftPokemon(pokemon);
    else this.addChoice(pokemon);
  }

  draftPokemon(pokemon: DraftChoice): void {
    if (pokemon.cost == null) return;
    const choice = toChoice(pokemon, pokemon.cost);
    this.edit((working) => ({
      ...working,
      draft: [...working.draft, choice],
      picks: working.picks
        .slice(1)
        .map((round) => round.filter((pick) => pick.id !== pokemon.id)),
    }));
  }

  removeDraftedPokemon(pokemon: League.LeaguePokemon): void {
    this.edit((working) => ({
      ...working,
      draft: working.draft.filter((entry) => entry.id !== pokemon.id),
      picks: [[], ...working.picks],
    }));
    this.selectedPick.set(0);
  }

  addChoice(pokemon: DraftChoice): void {
    if (pokemon.cost == null) return;
    const choice = toChoice(pokemon, pokemon.cost);
    const slot = this.selectedPick();
    if (!this.settings().sequentialTurns) {
      let picks: League.LeaguePokemon[][] = [];
      this.edit((working) => {
        picks = working.picks.map((round, i) => (i === slot ? [choice] : round));
        return { ...working, queueEdited: true, picks };
      });
      const nextEmpty = picks.findIndex((round) => round.length === 0);
      if (nextEmpty !== -1) this.selectedPick.set(nextEmpty);
      return;
    }
    this.edit((working) => ({
      ...working,
      queueEdited: true,
      picks: working.picks.map((round, i) =>
        i === slot ? [...round, choice] : round,
      ),
    }));
  }

  saveDraft(): void {
    const team = this.selectedTeam();
    const saved = this.savedTeam();
    if (!this.canSave() || !team || !saved) return;
    this.isSubmitting.set(true);

    const savedIds = new Set(idsOf(saved.draft));
    const currentIds = new Set(idsOf(team.draft));
    const add = team.draft
      .filter((pokemon) => !savedIds.has(pokemon.id))
      .map((pokemon) => ({ pokemonId: pokemon.id, addons: pokemon.addons }));
    const remove = saved.draft
      .filter((pokemon) => !currentIds.has(pokemon.id))
      .map((pokemon) => pokemon.id);
    const picks = team.picks.map((round) =>
      round.map((pick) => ({ pokemonId: pick.id, addons: pick.addons })),
    );

    this.leagueService
      .draftPokemon(team.id, { add, remove, picks })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isSubmitting.set(false);
          this.rebaseWorking();
        }),
      )
      .subscribe({
        next: (data) => {
          this.working.set(null);
          this.applyDraftDetails(data);
        },
        error: (err) =>
          this.notificationService.show(
            apiErrorMessage(err, SAVE_FAILED_TOAST),
            'error',
          ),
      });
  }

  private pickButtonLabel(now: string, queued: string): string | undefined {
    if (!this.isInProgress()) return undefined;
    const canDraft = this.canDraft();
    if (!this.settings().sequentialTurns) return canDraft ? now : undefined;
    const slot = this.selectedPick();
    if (canDraft && !slot) return now;
    const team = this.selectedTeam();
    if (!team?.picks.length) return undefined;
    return `${queued} (${slot + team.draft.length + 1})`;
  }
}
