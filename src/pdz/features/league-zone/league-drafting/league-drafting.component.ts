import { DatePipe } from '@angular/common';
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
import {
  formatCountdown,
  formatTurnLength,
} from '@pdz/features/league-zone/league.util';
import {
  activeMsLeft,
  liveBankSeconds,
  pausedUntil,
  wallTimeBefore,
} from '@pdz/features/league-zone/league-drafting/turn-clock';
import {
  CATCH_UP_FAILED_TOAST,
  DRAFT_FAILED_TOAST,
  REMOVE_FAILED_TOAST,
  SAVE_QUEUE_FAILED_TOAST,
  halfwayToast,
  organizerChangeToast,
} from '@pdz/features/league-zone/league-drafting/draft-toasts';
import { DraftOrderDialogComponent } from '@pdz/features/league-zone/league-drafting/draft-order-dialog/draft-order-dialog.component';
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
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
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
  pauses?: League.ClockInterval[];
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
    skipCount?: number;
    turnLength?: number;
    bankSeconds?: number;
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

interface DraftCompletedEvent {
  poolSlug: string;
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

type DoneRow =
  | { kind: 'drafted'; round: number; pokemon: League.LeaguePokemon }
  | { kind: 'hidden'; round: number };

type UpcomingRow = {
  round: number;
  slot: number | null;
  picksAway: number | null;
  now: boolean;
  optional: boolean;
  choices: League.LeaguePokemon[];
};

type RosterView = { done: DoneRow[]; upcoming: UpcomingRow[] };

type ChoiceBlock = 'taken' | 'points';

type BoardSettings = {
  leagueName: string;
  poolName: string;
  points: number;
  enforceBudget: boolean;
  enforceTierLimits: boolean;
  tierRequirements: { tierId: string; tierName: string; required: number }[];
  roundSeats: number[][];
  sequentialTurns: boolean;
  picksBlind: boolean;
  canSeeAllPicks: boolean;
  allowDuplicates: boolean;
  roundCount: number;
  minPicks: number;
  teamOrder: string[];
  orderHidden: boolean;
  orderRevealAt: string | null;
  orderBadge: string | null;
};

function placeholderTeam(index: number): League.LeagueTeam {
  return {
    id: `slot-${index}`,
    slug: '',
    name: `Team ${index + 1}`,
    draft: [],
    picks: [],
    isCoach: false,
    coach: '',
    pointTotal: 0,
  };
}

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

function rosterLimits(settings: BoardSettings): string[] {
  const fits = [
    ...(settings.points && settings.enforceBudget
      ? ['fit the points budget']
      : []),
    ...(settings.tierRequirements.length && settings.enforceTierLimits
      ? ['fill the required tiers']
      : []),
  ];
  return [
    ...(fits.length ? [`Every roster has to ${fits.join(' and ')}.`] : []),
    ...(settings.points && !settings.enforceBudget
      ? ['Rosters can go over the points budget.']
      : []),
  ];
}

const EMPTY_SETTINGS: BoardSettings = {
  leagueName: '',
  poolName: '',
  points: 0,
  enforceBudget: true,
  enforceTierLimits: true,
  tierRequirements: [],
  roundSeats: [],
  sequentialTurns: true,
  picksBlind: false,
  canSeeAllPicks: false,
  allowDuplicates: false,
  roundCount: 0,
  minPicks: 0,
  teamOrder: [],
  orderHidden: false,
  orderRevealAt: null,
  orderBadge: null,
};

const COUNTDOWN_TICK_MS = 1000;
const AUTOSAVE_DELAY_MS = 30_000;
const SAVE_RETRY_MS = 1000;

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
  return Array.from({ length: Math.max(a.length, b.length) }).every((_, slot) =>
    sameChoices(a[slot], b[slot]),
  );
}

function costOf(pokemon: League.LeaguePokemon[]): number {
  return pokemon.reduce((points, entry) => points + (entry.cost ?? 0), 0);
}

function snipeLabel(pokemon: League.LeaguePokemon | undefined): string | null {
  const count = pokemon?.snipes ?? 0;
  if (!count) return null;
  return `sniped ${count} ${count === 1 ? 'team' : 'teams'}`;
}

function withoutPokemon(
  picks: League.LeaguePokemon[][],
  id: string | undefined,
): League.LeaguePokemon[][] {
  if (!id) return picks;
  return picks.map((round) => round.filter((pick) => pick.id !== id));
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
    types: pokemon.types,
    addons: pokemon.addons,
  };
}

@Component({
  selector: 'pdz-league-drafting',
  imports: [
    DatePipe,
    TierListComponent,
    SpriteComponent,
    IconComponent,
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
    SectionComponent,
    EmptyStateComponent,
    MeterComponent,
    CdkDropList,
    CdkDropListGroup,
    CdkDrag,
    TooltipDirective,
    HelpComponent,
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
export class LeagueDraftComponent implements GuardsUnsavedChanges, DraftPicker {
  private notificationService = inject(LeagueNotificationService);
  private eventStream = inject(EventStreamService);
  private leagueService = inject(LeagueZoneService);
  private destroyRef = inject(DestroyRef);
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private route = inject(ActivatedRoute);
  private dialog = inject(DialogService);
  private zone = inject(NgZone);

  private reload$ = new Subject<'load' | 'catch-up'>();
  private scrolledPick: string | null = null;
  private following = true;
  private remindedTurn: string | null = null;

  private readonly ticker = viewChild<ElementRef<HTMLOListElement>>('ticker');
  readonly nowOffscreen = signal<'before' | 'after' | null>(null);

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
  readonly clockMode = signal<League.ClockMode>('turn');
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
    const { teamOrder, roundSeats, orderHidden } = this.settings();
    const byId = this.teamsById();
    const ordered = orderHidden
      ? this.teams().map((_, index) => placeholderTeam(index))
      : teamOrder
          .map((teamId) => byId.get(teamId))
          .filter((team): team is League.LeagueTeam => team !== undefined);
    return roundSeats.map((seats) =>
      seats
        .map((seat) => ordered[seat])
        .filter((team): team is League.LeagueTeam => team !== undefined),
    );
  });

  readonly draftHelp = computed(() => {
    const { sequentialTurns } = this.settings();
    const limits = rosterLimits(this.settings());
    return sequentialTurns
      ? [
          'Teams draft one Pokémon per turn, in the order shown, until every roster is full.',
          'On your turn, Draft takes the Pokémon right away.',
          'Queue picks for later turns, with backups in case someone takes your first choice. When your turn comes, the first one still available is drafted for you, but only from picks you lock in.',
          'Missed picks can be made up any time after the last turn.',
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

  readonly isPreDraft = computed(() => this.status() === 'PRE_DRAFT');

  readonly clockPausedUntil = computed(() => {
    const pick = this.currentPick();
    if (!pick?.skipTime) return null;
    const until = pausedUntil(this.now(), pick.pauses);
    return until === null
      ? null
      : new Date(until).toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        });
  });

  readonly skipTimeDisplay = computed(() => {
    const pick = this.currentPick();
    if (!pick?.skipTime) return null;
    const until = this.clockPausedUntil();
    if (until) return `Paused until ${until}`;
    const left = activeMsLeft(
      this.now(),
      new Date(pick.skipTime).getTime(),
      pick.pauses,
    );
    return left > 0 ? formatCountdown(left) : "Time's Up";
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

  readonly isCompleted = computed(() => this.status() === 'COMPLETED');

  readonly myShortenedTurns = computed(() => {
    if (this.noTimer() || this.isCompleted()) return null;
    const team = this.teams().find(
      (entry) => entry.isCoach && (entry.skipCount ?? 0) > 0,
    );
    if (!team?.turnLength) return null;
    const skips = team.skipCount ?? 0;
    return `${skips} ${skips === 1 ? 'skip' : 'skips'}, so your turns are ${formatTurnLength(team.turnLength)}`;
  });

  readonly myBank = computed(() => {
    if (this.clockMode() !== 'bank' || this.noTimer() || this.isCompleted())
      return null;
    const team = this.teams().find((entry) => entry.isCoach);
    if (team?.bankSeconds == null) return null;
    const seconds = this.onTheClock()
      ? liveBankSeconds(team.bankSeconds, this.currentPick(), this.now())
      : team.bankSeconds;
    return seconds > 0
      ? `${formatCountdown(seconds * 1000)} in your bank`
      : 'Your bank is empty, so your turns are 1 minute';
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
    () =>
      (this.isInProgress() || this.isCompleted()) && this.draftableCount() > 0,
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
    if (!team?.isCoach) return null;
    if (this.canDraft()) return 'draft';
    if (!this.queueOpen()) return null;
    return this.settings().sequentialTurns && team.picks.length
      ? 'queue'
      : null;
  });

  readonly pickPanel = computed(() => (this.pickMode() ? DRAFT_PANEL : null));

  readonly queueOpen = computed(
    () =>
      this.isInProgress() || (this.isPreDraft() && !this.settings().orderHidden),
  );

  readonly queueEditable = computed(() => {
    const team = this.selectedTeam();
    return this.queueOpen() && this.settings().sequentialTurns && !!team?.isCoach;
  });

  readonly roster = computed<RosterView>(() => {
    const team = this.selectedTeam();
    if (!team) return { done: [], upcoming: [] };
    const { roundCount, minPicks, sequentialTurns } = this.settings();
    const editable = this.queueEditable();
    const rounds = this.pickRounds();
    const now = this.pickSlots().find((slot) => slot.state === 'picking');
    const doneCount = team.picksHidden
      ? Math.max(team.pickCount ?? 0, team.draft.length)
      : team.draft.length;
    const upcomingCount = Math.max(
      roundCount - doneCount,
      editable ? team.picks.length : 0,
      0,
    );
    const done = Array.from({ length: doneCount }, (_, round) => {
      const pokemon = team.draft[round];
      return pokemon
        ? { kind: 'drafted' as const, round, pokemon }
        : { kind: 'hidden' as const, round };
    });
    const upcoming = Array.from({ length: upcomingCount }, (_, index) => {
      const round = doneCount + index;
      const pick = rounds[round]?.find((entry) => entry.team.id === team.id);
      const slot = editable && index < team.picks.length ? index : null;
      const pickNumber = sequentialTurns ? (pick?.number ?? null) : null;
      return {
        round,
        slot,
        picksAway:
          now && pickNumber && pickNumber > now.number
            ? pickNumber - now.number
            : null,
        now: pick?.state === 'picking',
        optional: round >= minPicks,
        choices: slot === null ? [] : team.picks[slot],
      };
    });
    return { done, upcoming };
  });

  readonly queueOptions = computed<QueueOption[]>(() =>
    this.roster().upcoming.flatMap((row) =>
      row.slot === null
        ? []
        : [
            {
              slot: row.slot,
              round: row.round,
              picksAway: row.picksAway,
              optional: row.optional,
              choices: row.choices,
            },
          ],
    ),
  );

  readonly plannedPoints = computed(() => {
    const team = this.selectedTeam();
    if (!team || !this.settings().points || !this.queueEditable()) return null;
    const firsts = team.picks.map(
      (choices) =>
        choices.find((choice) => !this.choiceBlock(choice))?.cost ?? 0,
    );
    if (!firsts.some((cost) => cost > 0)) return null;
    return firsts.reduce((sum, cost) => sum + cost, team.pointTotal);
  });

  private readonly takenByOthers = computed(() => {
    const team = this.selectedTeam();
    return team ? this.takenElsewhere(team.id) : new Set<string>();
  });

  leadChoice(choices: League.LeaguePokemon[]): number {
    return choices.findIndex((choice) => !this.choiceBlock(choice));
  }

  choiceBlock(choice: League.LeaguePokemon): ChoiceBlock | null {
    if (this.takenByOthers().has(choice.id)) return 'taken';
    const left = this.pointsLeft();
    return this.budgetEnforced() &&
      left !== null &&
      (choice.cost ?? 0) > left
      ? 'points'
      : null;
  }

  readonly budgetEnforced = computed(() => this.settings().enforceBudget);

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
    this.destroyRef.onDestroy(() => this.clearSaveTimer());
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
      const halfway = wallTimeBefore(
        deadline,
        (pick.turnLength * 1000) / 2,
        pick.pauses,
      );
      const delay = halfway - Date.now();
      if (delay <= 0) return;
      const id = setTimeout(() => {
        this.remindedTurn = turn;
        this.notificationService.show(
          halfwayToast(activeMsLeft(Date.now(), deadline, pick.pauses)),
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
        this.nowOffscreen.set(null);
        return;
      }
      const side = () =>
        target.getBoundingClientRect().left <
        container.getBoundingClientRect().left
          ? 'before'
          : 'after';
      const observer = new IntersectionObserver(
        ([entry]) =>
          this.nowOffscreen.set(entry.isIntersecting ? null : side()),
        { root: container, threshold: 0.6 },
      );
      const onScroll = () => {
        if (this.nowOffscreen()) this.nowOffscreen.set(side());
      };
      observer.observe(target);
      container.addEventListener('scroll', onScroll, { passive: true });
      onCleanup(() => {
        observer.disconnect();
        container.removeEventListener('scroll', onScroll);
      });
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
    this.clearSaveTimer();
    this.selectedTeamId.set(team.id);
    this.working.set(null);
  }

  async viewTeam(team: League.LeagueTeam): Promise<void> {
    if (this.teamSwitchLocked() || team.id === this.savedTeam()?.id) return;
    if (await this.saveNow()) this.selectTeam(team);
  }

  canDeactivate(): boolean | Promise<boolean> {
    return this.hasPendingChanges() ? this.saveNow() : true;
  }

  pickLabel(slot: PickSlot): string {
    const detail = {
      drafted: slot.pokemon?.name ?? '',
      hidden: 'hidden',
      picking: 'picking now',
      skipped: 'skipped',
      upcoming: 'upcoming',
    }[slot.state];
    const label = `Round ${slot.round + 1}, pick ${slot.number}: ${slot.team.name}, ${detail}`;
    const snipes = slot.state === 'drafted' ? snipeLabel(slot.pokemon) : null;
    return snipes ? `${label}, ${snipes}` : label;
  }

  expandOrder(): void {
    this.dialog.open(DraftOrderDialogComponent, {
      heading: 'Draft Order',
      size: 'full',
      data: {
        rounds: this.pickRounds,
        viewedTeamId: computed(() => this.selectedTeam()?.id),
      },
    });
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
      enforceBudget: data.enforceBudget !== false,
      enforceTierLimits: data.enforceTierLimits !== false,
      tierRequirements: data.tierRequirements ?? [],
      roundSeats: data.roundSeats ?? [],
      sequentialTurns: data.sequentialTurns,
      picksBlind: data.picksBlind,
      canSeeAllPicks: data.canSeeAllPicks,
      allowDuplicates: data.allowDuplicates,
      roundCount: data.rounds,
      minPicks: data.minDraftCount ?? data.rounds,
      teamOrder: data.teamOrder,
      orderHidden:
        data.useRandomSeeding &&
        !data.orderDrawnAt &&
        data.status === 'PRE_DRAFT',
      orderRevealAt: data.orderRevealAt ?? null,
      orderBadge: data.orderDrawnAt
        ? data.useRandomSeeding
          ? 'Drawn by DraftZone'
          : 'Edited by Organizer'
        : null,
    });
    this.teams.set(data.teams);
    this.currentPick.set(data.currentPick);
    this.canDraftCounts.set(data.canDraftCounts ?? {});
    this.stuckTeams.set(data.stuckTeams ?? []);
    this.noTimer.set(data.noTimer);
    this.clockMode.set(data.clockMode ?? 'turn');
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
    const owned = new Set(idsOf(team.draft));
    const picks = shiftQueue(
      working.picks,
      team.draft.length - working.drafted,
    ).map((slot) => slot.filter((pokemon) => !owned.has(pokemon.id)));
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
    this.scheduleSave();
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
      this.teams.update((teams) =>
        teams.map((team) =>
          team.id === data.team.id
            ? {
                ...team,
                draft: pokemon ? data.team.draft : team.draft,
                pointTotal: pokemon ? costOf(data.team.draft) : team.pointTotal,
                pickCount: (team.pickCount ?? team.draft.length) + 1,
                picks: withoutPokemon(team.picks.slice(1), pokemon?.id),
                skipCount: data.team.skipCount ?? team.skipCount,
                turnLength: data.team.turnLength ?? team.turnLength,
                bankSeconds: data.team.bankSeconds ?? team.bankSeconds,
              }
            : team,
        ),
      );
      this.canDraftCounts.set(data.canDraftCounts ?? {});
      this.stuckTeams.set(data.stuckTeams ?? []);
      this.rebaseWorking();
    });

    this.forThisPool<DraftPickUpdatedEvent>('league.draft.updated', (data) => {
      const pokemon = data.pokemon;
      const message = organizerChangeToast({
        teamName: data.team.name,
        round: data.round,
        pokemon: data.pokemon,
        previous: data.previous,
        picksHidden: this.teamsById().get(data.team.id)?.picksHidden,
      });
      this.teams.update((teams) =>
        teams.map((team) =>
          team.id === data.team.id
            ? {
                ...team,
                draft: data.team.draft,
                pointTotal: costOf(data.team.draft),
                picks: withoutPokemon(team.picks, pokemon?.id),
              }
            : team,
        ),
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

    this.forThisPool<{ poolSlug: string }>('league.draft.order', () =>
      this.reload$.next('catch-up'),
    );

    this.forThisPool<{ poolSlug: string }>('league.draft.skip', () =>
      this.reload$.next('catch-up'),
    );

    this.forThisPool<DraftCompletedEvent>('league.draft.completed', (data) => {
      this.status.set('COMPLETED');
      this.canDraftCounts.set(data.canDraftCounts ?? {});
      this.stuckTeams.set(data.stuckTeams ?? []);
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

  saveNow(): Promise<boolean> {
    this.clearSaveTimer();
    const team = this.selectedTeam();
    if (!team || !this.hasPendingChanges()) return Promise.resolve(true);
    if (this.isSubmitting()) {
      this.scheduleSave(SAVE_RETRY_MS);
      return Promise.resolve(false);
    }
    return this.saveQueue(team.id, team.picks, SAVE_QUEUE_FAILED_TOAST, true);
  }

  private scheduleSave(delay = AUTOSAVE_DELAY_MS): void {
    this.clearSaveTimer();
    if (!this.hasPendingChanges()) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveNow();
    }, delay);
  }

  private clearSaveTimer(): void {
    if (this.saveTimer === null) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
  }

  private saveQueue(
    teamId: string,
    queue: League.LeaguePokemon[][],
    failure: string,
    replacesQueue = false,
  ): Promise<boolean> {
    const picks = queue.map((choices) =>
      choices.map((pick) => ({ pokemonId: pick.id, addons: pick.addons })),
    );
    return this.submit(teamId, { picks }, failure, replacesQueue);
  }

  private submit(
    teamId: string,
    payload: DraftPayload,
    failure: string,
    replacesQueue = false,
  ): Promise<boolean> {
    this.isSubmitting.set(true);
    return new Promise((resolve) => {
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
            resolve(true);
          },
          error: (err) => {
            this.notificationService.show(
              apiErrorMessage(err, failure),
              'error',
            );
            resolve(false);
          },
        });
    });
  }
}
