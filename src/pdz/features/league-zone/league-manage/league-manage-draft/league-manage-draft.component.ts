import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
} from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { LeagueNotificationService } from '@pdz/features/league-zone/league-notification.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  formatCountdown,
  formatTurnLength,
} from '@pdz/features/league-zone/league.util';
import { PoolSwitcherComponent } from '@pdz/features/league-zone/league-widgets/pool-switcher/pool-switcher.component';
import {
  activeMsLeft,
  liveBankSeconds,
  pausedUntil,
} from '@pdz/features/league-zone/league-drafting/turn-clock';
import {
  ClockAdjustDialogComponent,
  ClockAdjustDialogData,
} from './clock-adjust-dialog.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent, ChipTone } from '@pdz/shared/data/chip/chip.component';
import { PokemonSearchComponent } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { askChangeReason } from '@pdz/features/league-zone/dialogs/change-reason-dialog/change-reason-dialog.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { formatMatchTime } from '@pdz/shared/time/timezone';
import { BehaviorSubject, EMPTY, Observable, Subject, interval } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  filter,
  finalize,
  map,
  switchMap,
  takeUntil,
  tap,
} from 'rxjs/operators';
import {
  LeagueManageService,
  PoolDetails,
} from '@pdz/features/league-zone/league-manage/league-manage.service';

type DraftStatus = PoolDetails['status'];
type OrderProgression = 'snake' | 'linear' | 'thuemorse';
type CurrentPick = {
  round: number;
  position: number;
  skipTime?: Date;
  turnLength?: number;
  pauses?: League.ClockInterval[];
};

const TIMEZONES = Intl.supportedValuesOf('timeZone');

interface DraftCounterEvent {
  poolSlug: string;
  currentPick: CurrentPick;
  nextTeam: string;
  canDraftCounts?: Record<string, number>;
  stuckTeams?: League.StuckTeam[];
}

interface DraftTeamEvent {
  poolSlug: string;
  team: {
    id: string;
    name: string;
    draft: League.LeaguePokemon[];
    bankSeconds?: number;
  };
  canDraftCounts?: Record<string, number>;
  stuckTeams?: League.StuckTeam[];
}

interface DraftAddedEvent extends DraftTeamEvent {
  pick: { pokemon: League.LeaguePokemon };
}

interface DraftStatusEvent {
  poolSlug: string;
  status: DraftStatus;
  noTimer?: boolean;
  currentPick?: CurrentPick;
}

export interface DraftTurn {
  key: string;
  round: number;
  position: number;
  team: League.LeagueTeam;
  pokemon?: League.LeaguePokemon;
  state: 'picked' | 'current' | 'skipped' | 'upcoming';
}

export interface DraftTurnRound {
  round: number;
  turns: DraftTurn[];
}

interface DraftSettings {
  name: string;
  channelId: string;
  orderProgression: OrderProgression;
  sequentialTurns: boolean;
  picksVisibleTo: League.PicksVisibleTo;
  allowDuplicates: boolean;
  allowRemovals: boolean;
}

const STATUS_LABELS: Record<DraftStatus, string> = {
  PRE_DRAFT: 'Not started',
  IN_PROGRESS: 'In progress',
  PAUSED: 'Paused',
  COMPLETED: 'Draft complete',
};

const STATUS_TONES: Record<DraftStatus, ChipTone> = {
  PRE_DRAFT: 'info',
  IN_PROGRESS: 'success',
  PAUSED: 'warning',
  COMPLETED: 'neutral',
};

type DraftStateAction = 'play' | 'pause' | 'finish';

const STATE_FAILURES: Record<DraftStateAction, string> = {
  play: 'Could not start the draft.',
  pause: 'Could not pause the draft.',
  finish: 'Could not finish the draft.',
};

const COUNTDOWN_TICK_MS = 1000;

const EMPTY_SETTINGS: DraftSettings = {
  name: '',
  channelId: '',
  orderProgression: 'snake',
  sequentialTurns: false,
  picksVisibleTo: 'everyone',
  allowDuplicates: false,
  allowRemovals: false,
};

@Component({
  selector: 'pdz-league-manage-draft',
  imports: [
    DatePipe,
    PokemonSearchComponent,
    PokemonComponent,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CardComponent,
    ChipComponent,
    CheckComponent,
    ChoiceDirective,
    EmptyStateComponent,
    PoolSwitcherComponent,
    RouterLink,
    PageComponent,
    PageHeaderComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './league-manage-draft.component.html',
  styleUrl: './league-manage-draft.component.scss',
})
export class LeagueManageDraftComponent implements OnInit {
  private leagueManageService = inject(LeagueManageService);
  private leagueZoneService = inject(LeagueZoneService);
  private eventStream = inject(EventStreamService);
  private notificationService = inject(LeagueNotificationService);
  private tierListService = inject(TierListService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private dialogs = inject(DialogService);

  private countdownReset$ = new Subject<void>();

  readonly pokemonList$ = new BehaviorSubject<DraftPokemon[]>([]);

  readonly teams = signal<League.LeagueTeam[]>([]);
  readonly status = signal<DraftStatus>('IN_PROGRESS');
  readonly noTimer = signal(false);
  readonly roundSeats = signal<number[][]>([]);
  readonly teamOrder = signal<string[]>([]);
  readonly currentPick = signal<CurrentPick | undefined>(undefined);
  readonly canDraftCounts = signal<Record<string, number>>({});
  readonly stuckTeams = signal<League.StuckTeam[]>([]);
  readonly pickTimeDisplay = signal<string | null>(null);

  readonly useRandomSeeding = signal(true);
  readonly pendingUseRandomSeeding = linkedSignal(() =>
    this.useRandomSeeding(),
  );
  readonly pendingOrder = linkedSignal(() => [...this.teamOrder()]);
  readonly orderSaving = signal(false);
  readonly orderDrawnAt = signal<string | null>(null);
  readonly orderRevealAt = signal<string | null>(null);
  private readonly autoStart = signal<PoolDetails['autoStart']>(null);
  readonly autoStartText = computed(() => {
    const start = this.autoStart();
    if (!start || this.status() !== 'PRE_DRAFT') return null;
    if (start.wait) return start.wait;
    return new Date(start.at).getTime() > Date.now()
      ? `Starts automatically ${formatMatchTime(start.at, true)}`
      : 'The draft is about to start.';
  });
  readonly revealing = signal(false);
  readonly forgivingTeam = signal<string | null>(null);

  readonly orderHidden = computed(
    () =>
      this.useRandomSeeding() &&
      !this.orderDrawnAt() &&
      this.status() === 'PRE_DRAFT' &&
      this.settings().sequentialTurns,
  );

  readonly orderBadge = computed(() => {
    if (!this.orderDrawnAt()) return null;
    return this.useRandomSeeding()
      ? 'Drawn by DraftZone'
      : 'Edited by Organizer';
  });

  readonly settings = signal<DraftSettings>(EMPTY_SETTINGS);

  readonly pauseMode = signal<League.PauseMode>('off');
  readonly clockMode = signal<League.ClockMode>('turn');
  private readonly clockNow = signal(Date.now());
  readonly timezones = TIMEZONES;
  readonly zoningTeam = signal<string | null>(null);

  readonly editingKey = signal<string | null>(null);
  readonly pendingKey = signal<string | null>(null);

  readonly poolSlug = computed(() => this.leagueZoneService.poolSlug());

  readonly settingsLink = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.leagueZoneService.leagueSlug(),
    'tournaments',
    this.leagueZoneService.tournamentSlug(),
    LEAGUE_ZONE_MANAGE_PATH,
    'settings',
  ]);

  readonly statusLabel = computed(() => STATUS_LABELS[this.status()]);
  readonly statusTone = computed(() => STATUS_TONES[this.status()]);

  readonly canEditOrder = computed(() => this.status() === 'PRE_DRAFT');

  readonly canReorderTeams = computed(
    () => this.canEditOrder() && !this.pendingUseRandomSeeding(),
  );

  readonly canToggleRandom = computed(
    () =>
      this.canEditOrder() && !(this.orderDrawnAt() && !this.useRandomSeeding()),
  );

  readonly showReveal = computed(
    () => this.orderHidden() && this.pendingUseRandomSeeding(),
  );

  private readonly teamsById = computed(
    () => new Map(this.teams().map((team) => [team.id, team])),
  );

  private readonly orderedTeams = computed(() =>
    this.resolveOrder(this.teamOrder()),
  );

  readonly orderPreview = computed(() => {
    if (this.showReveal())
      return [...this.teams()].sort((a, b) => a.name.localeCompare(b.name));
    return this.resolveOrder(
      this.pendingUseRandomSeeding() ? this.teamOrder() : this.pendingOrder(),
    );
  });

  readonly isOrderDirty = computed(() => {
    if (this.pendingUseRandomSeeding() !== this.useRandomSeeding()) return true;
    if (this.pendingUseRandomSeeding()) return false;
    const pending = this.pendingOrder();
    const saved = this.teamOrder();
    return (
      pending.length !== saved.length ||
      pending.some((id, index) => id !== saved[index])
    );
  });

  readonly rounds = computed<DraftTurnRound[]>(() => {
    const teams = this.orderedTeams();
    return this.roundSeats().map((seats, round) => {
      const order = seats
        .map((seat) => teams[seat])
        .filter((team): team is League.LeagueTeam => team !== undefined);
      return {
        round,
        turns: order.map((team, position) => {
          const pokemon = team.draft[round];
          return {
            key: `${team.id}:${round}`,
            round,
            position,
            team,
            pokemon,
            state: this.turnState(round, position, pokemon),
          };
        }),
      };
    });
  });

  readonly currentTurn = computed(() => {
    const pick = this.currentPick();
    if (!pick) return undefined;
    return this.rounds()[pick.round]?.turns.find(
      (turn) => turn.position === pick.position,
    );
  });

  readonly owedPicks = computed(() =>
    Object.entries(this.canDraftCounts()).flatMap(([teamId, count]) => {
      const team = this.teamsById().get(teamId);
      return team && count > 0 ? [{ team, count }] : [];
    }),
  );

  readonly owedSummary = computed(() =>
    this.owedPicks()
      .map(({ team, count }) => `${team.name} (${count})`)
      .join(', '),
  );

  readonly clockStuckReason = computed(() => {
    const turn = this.currentTurn();
    if (!turn || this.status() !== 'IN_PROGRESS') return null;
    return (
      this.stuckTeams().find((entry) => entry.teamId === turn.team.id)
        ?.reason ?? null
    );
  });

  readonly stuckSummary = computed(() => {
    const onClock = this.clockStuckReason()
      ? this.currentTurn()?.team.id
      : undefined;
    return this.stuckTeams()
      .flatMap((entry) => {
        const team = this.teamsById().get(entry.teamId);
        return team && team.id !== onClock ? [team.name] : [];
      })
      .join(', ');
  });

  ngOnInit(): void {
    this.tierListService
      .getTierList()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tierList }) =>
          this.pokemonList$.next(
            tierList.flatMap((tier) =>
              tier.pokemon.map((pokemon) => ({
                id: pokemon.id,
                name: pokemon.name,
              })),
            ),
          ),
        error: () =>
          this.notificationService.show(
            'Could not load the tier list; picks cannot be set.',
            'error',
          ),
      });

    this.route.paramMap
      .pipe(
        map((params) => params.get('poolSlug')),
        distinctUntilChanged(),
        tap(() => this.resetPendingEdits()),
        switchMap((poolSlug) =>
          this.leagueZoneService.getPoolDetails(poolSlug ?? undefined),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((data) => {
        this.applyPoolDetails(data);
        this.startCountdown();
      });

    this.eventStream
      .reconnected()
      .pipe(
        switchMap(() =>
          this.leagueZoneService
            .getPoolDetails(this.poolSlug() ?? undefined)
            .pipe(
              catchError((error) => {
                this.showError(
                  'Could not catch up on the draft after reconnecting.',
                  error,
                );
                return EMPTY;
              }),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((data) => {
        this.applyPoolDetails(data);
        this.startCountdown();
      });

    this.on<DraftAddedEvent>('league.draft.added').subscribe((data) => {
      this.replaceDraft(data.team);
      if (data.canDraftCounts) this.canDraftCounts.set(data.canDraftCounts);
      if (data.stuckTeams) this.stuckTeams.set(data.stuckTeams);
    });

    this.on<DraftTeamEvent>('league.draft.updated').subscribe((data) => {
      this.replaceDraft(data.team);
      if (data.canDraftCounts) this.canDraftCounts.set(data.canDraftCounts);
      if (data.stuckTeams) this.stuckTeams.set(data.stuckTeams);
    });

    this.on<DraftCounterEvent>('league.draft.counter').subscribe((data) => {
      this.currentPick.set(data.currentPick);
      if (data.canDraftCounts) this.canDraftCounts.set(data.canDraftCounts);
      if (data.stuckTeams) this.stuckTeams.set(data.stuckTeams);
      this.startCountdown();
    });

    this.on<{ poolSlug: string }>('league.draft.order')
      .pipe(
        switchMap(() =>
          this.leagueZoneService
            .getPoolDetails(this.poolSlug() ?? undefined)
            .pipe(
              catchError((error) => {
                this.showError('Could not load the drawn order.', error);
                return EMPTY;
              }),
            ),
        ),
      )
      .subscribe((data) => this.applyPoolDetails(data));

    this.on<{ poolSlug: string }>('league.draft.skip')
      .pipe(
        switchMap(() =>
          this.leagueZoneService
            .getPoolDetails(this.poolSlug() ?? undefined)
            .pipe(
              catchError((error) => {
                this.showError('Could not refresh skips after a skip.', error);
                return EMPTY;
              }),
            ),
        ),
      )
      .subscribe((data) => this.applyPoolDetails(data));

    this.on<DraftStatusEvent>('league.draft.status').subscribe((data) => {
      this.status.set(data.status);
      if (data.noTimer !== undefined) this.noTimer.set(data.noTimer);
      if (data.currentPick) this.currentPick.set(data.currentPick);
      this.startCountdown();
    });

    this.destroyRef.onDestroy(() => this.countdownReset$.next());
  }

  takenIdsFor(turn: DraftTurn): string[] {
    const teams = this.settings().allowDuplicates ? [turn.team] : this.teams();
    return teams.flatMap((team) => team.draft.map((pokemon) => pokemon.id));
  }

  turnCoach(turn: DraftTurn): string {
    return turn.pokemon?.picker || turn.team.coach || 'Unknown coach';
  }

  roundPickedCount(round: DraftTurnRound): number {
    return round.turns.filter((turn) => turn.pokemon).length;
  }

  canSetTurn(turn: DraftTurn): boolean {
    return turn.round <= turn.team.draft.length;
  }

  canMakeCurrent(turn: DraftTurn): boolean {
    return (
      this.settings().sequentialTurns &&
      !turn.pokemon &&
      turn.state !== 'current'
    );
  }

  isEditing(turn: DraftTurn): boolean {
    return this.editingKey() === turn.key;
  }

  isPending(turn: DraftTurn): boolean {
    return this.pendingKey() === turn.key;
  }

  startEdit(turn: DraftTurn): void {
    if (this.canSetTurn(turn)) this.editingKey.set(turn.key);
  }

  cancelEdit(): void {
    this.editingKey.set(null);
  }

  onPoolSelected(poolSlug: string): void {
    this.router.navigate([
      '/',
      LEAGUE_ZONE_PATH,
      this.leagueZoneService.leagueSlug(),
      'tournaments',
      this.leagueZoneService.tournamentSlug(),
      LEAGUE_ZONE_MANAGE_PATH,
      'pools',
      poolSlug,
      'draft',
    ]);
  }

  async setTurnPick(turn: DraftTurn, pokemon: DraftPokemon): Promise<void> {
    if (!pokemon.id) return;
    const change = turn.pokemon
      ? await askChangeReason(this.dialogs, {
          heading: 'Change Pick',
          message: `${turn.team.name} gets ${pokemon.name} instead of ${turn.pokemon.name}.`,
          confirmLabel: 'Change Pick',
        })
      : {};
    if (!change) return;
    this.runTurnAction(
      turn,
      this.leagueManageService.setRoundPick(turn.team.id, turn.round, {
        pokemonId: pokemon.id,
        ...change,
      }),
      `Could not set ${pokemon.name} for ${turn.team.name}.`,
    );
  }

  async clearTurnPick(turn: DraftTurn): Promise<void> {
    const pokemon = turn.pokemon;
    if (!pokemon?.id) return;
    const change = await askChangeReason(this.dialogs, {
      heading: 'Clear Pick',
      message: `${turn.team.name} loses ${pokemon.name}.`,
      confirmLabel: 'Clear Pick',
      danger: true,
    });
    if (!change) return;
    this.runTurnAction(
      turn,
      this.leagueManageService.clearPick(
        turn.team.id,
        pokemon.id,
        change.reason,
      ),
      `Could not clear ${pokemon.name} from ${turn.team.name}.`,
    );
  }

  makeCurrentTurn(turn: DraftTurn): void {
    if (!this.canMakeCurrent(turn)) return;
    this.runTurnAction(
      turn,
      this.leagueManageService.setCurrentPick(turn.round, turn.position),
      `Could not move the draft to ${turn.team.name}'s turn.`,
    );
  }

  setState(state: DraftStateAction): void {
    this.leagueManageService
      .setDraftState(state)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error) => this.showError(STATE_FAILURES[state], error),
      });
  }

  async finishDraft(): Promise<void> {
    const confirmed = await this.dialogs.confirm('Finish Draft', {
      message:
        'The turn order ends now. Teams left short make up their picks any time.',
      confirmLabel: 'Finish Draft',
      confirmColor: 'danger',
    });
    if (confirmed) this.setState('finish');
  }

  toggleNoTimer(): void {
    const noTimer = !this.noTimer();
    this.leagueManageService
      .setNoTimer(noTimer)
      .subscribe(() => this.noTimer.set(noTimer));
  }

  skipNext(): void {
    this.leagueManageService.skipCurrentPick().subscribe();
  }

  skipNote(team: League.LeagueTeam): string | null {
    const skips = team.skipCount ?? 0;
    if (!skips) return null;
    const label = `${skips} ${skips === 1 ? 'skip' : 'skips'}`;
    return team.turnLength && !this.noTimer()
      ? `${label} · ${formatTurnLength(team.turnLength)} turns`
      : label;
  }

  private bankLeft(team: League.LeagueTeam): number | null {
    if (this.clockMode() !== 'bank' || team.bankSeconds == null) return null;
    const onClock =
      this.status() === 'IN_PROGRESS' &&
      this.currentTurn()?.team.id === team.id;
    return onClock
      ? liveBankSeconds(team.bankSeconds, this.currentPick(), this.clockNow())
      : team.bankSeconds;
  }

  bankNote(team: League.LeagueTeam): string | null {
    const seconds = this.bankLeft(team);
    if (seconds === null) return null;
    return seconds > 0 ? `${formatCountdown(seconds * 1000)} bank` : 'Bank empty';
  }

  async adjustBank(team: League.LeagueTeam): Promise<void> {
    await this.openClockAdjust('Set Bank', team.name, {
      kind: 'bank',
      teamId: team.id,
      seconds: this.bankLeft(team) ?? team.bankSeconds ?? 0,
    });
  }

  async adjustTimeLeft(): Promise<void> {
    const turn = this.currentTurn();
    const pick = this.currentPick();
    if (!turn || !pick) return;
    const seconds = pick.skipTime
      ? Math.round(
          activeMsLeft(
            Date.now(),
            new Date(pick.skipTime).getTime(),
            pick.pauses,
          ) / 1000,
        )
      : (pick.turnLength ?? 60);
    await this.openClockAdjust('Set Time Left', turn.team.name, {
      kind: 'time-left',
      seconds: Math.max(60, seconds),
    });
  }

  private async openClockAdjust(
    heading: string,
    subheading: string,
    data: ClockAdjustDialogData,
  ): Promise<void> {
    const details = await this.dialogs.open<
      ClockAdjustDialogComponent,
      PoolDetails,
      ClockAdjustDialogData
    >(ClockAdjustDialogComponent, {
      heading,
      subheading,
      size: 'sm',
      data,
    }).closed;
    if (!details) return;
    this.applyPoolDetails(details);
    this.startCountdown();
  }

  forgiveSkip(team: League.LeagueTeam): void {
    const skips = team.skipCount ?? 0;
    if (!skips || this.forgivingTeam()) return;
    this.forgivingTeam.set(team.id);
    this.leagueManageService
      .setSkipCount(team.id, skips - 1)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.forgivingTeam.set(null)),
      )
      .subscribe({
        next: (data) => this.applyPoolDetails(data),
        error: (error) =>
          this.showError(`Could not take a skip off ${team.name}.`, error),
      });
  }

  setClockTimezone(team: League.LeagueTeam, timezone: unknown): void {
    if (typeof timezone !== 'string' || !timezone) return;
    if (timezone === team.timezone || this.zoningTeam()) return;
    this.zoningTeam.set(team.id);
    this.leagueManageService
      .setClockTimezone(team.id, timezone)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.zoningTeam.set(null)),
      )
      .subscribe({
        next: (data) => this.applyPoolDetails(data),
        error: (error) =>
          this.showError(`Could not change ${team.name}'s timezone.`, error),
      });
  }

  async revealOrder(): Promise<void> {
    if (this.revealing()) return;
    const confirmed = await this.dialogs.confirm('Reveal Draft Order', {
      message: "Everyone sees the order right away. It can't be redrawn.",
      confirmLabel: 'Reveal Now',
    });
    if (!confirmed) return;
    this.revealing.set(true);
    this.leagueManageService
      .drawDraftOrder()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.revealing.set(false)),
      )
      .subscribe({
        next: (data) => this.applyPoolDetails(data),
        error: (error) =>
          this.showError('Could not reveal the draft order.', error),
      });
  }

  toggleRandomSeeding(): void {
    if (!this.canToggleRandom()) return;
    this.pendingUseRandomSeeding.update((value) => !value);
    if (!this.pendingUseRandomSeeding() && !this.pendingOrder().length) {
      this.pendingOrder.set(this.orderedTeams().map((team) => team.id));
    }
  }

  dropTeam(event: CdkDragDrop<League.LeagueTeam[]>): void {
    if (!this.canReorderTeams()) return;
    this.pendingOrder.update((order) => {
      const next = [...order];
      moveItemInArray(next, event.previousIndex, event.currentIndex);
      return next;
    });
  }

  saveOrder(): void {
    if (!this.isOrderDirty() || this.orderSaving()) return;
    this.orderSaving.set(true);

    const useRandomSeeding = this.pendingUseRandomSeeding();
    this.leagueManageService
      .setDraftOrder({
        useRandomSeeding,
        order: useRandomSeeding ? undefined : this.pendingOrder(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.orderSaving.set(false)),
      )
      .subscribe({
        next: (data) => this.applyPoolDetails(data),
        error: (error) => this.showError('Could not save draft order.', error),
      });
  }

  private on<T extends { poolSlug: string }>(event: string): Observable<T> {
    return this.eventStream.on<T>(event).pipe(
      filter((data) => this.leagueZoneService.poolSlug() === data.poolSlug),
      takeUntilDestroyed(this.destroyRef),
    );
  }

  private resolveOrder(ids: string[]): League.LeagueTeam[] {
    const byId = this.teamsById();
    const ordered = ids
      .map((teamId) => byId.get(teamId))
      .filter((team): team is League.LeagueTeam => team !== undefined);
    return ordered.length ? ordered : this.teams();
  }

  private turnState(
    round: number,
    position: number,
    pokemon?: League.LeaguePokemon,
  ): DraftTurn['state'] {
    if (pokemon) return 'picked';
    const pick = this.currentPick();
    if (!this.settings().sequentialTurns || !pick) return 'upcoming';
    if (pick.round === round && pick.position === position) return 'current';
    return pick.round > round ||
      (pick.round === round && pick.position > position)
      ? 'skipped'
      : 'upcoming';
  }

  private replaceDraft(team: DraftTeamEvent['team']): void {
    this.teams.update((teams) =>
      teams.map((entry) =>
        entry.id === team.id
          ? {
              ...entry,
              draft: team.draft,
              bankSeconds: team.bankSeconds ?? entry.bankSeconds,
            }
          : entry,
      ),
    );
  }

  private runTurnAction(
    turn: DraftTurn,
    request: Observable<PoolDetails>,
    failure: string,
  ): void {
    if (this.pendingKey()) return;
    this.pendingKey.set(turn.key);

    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pendingKey.set(null)),
      )
      .subscribe({
        next: (data) => {
          this.applyPoolDetails(data);
          this.editingKey.set(null);
        },
        error: (error) => this.showError(failure, error),
      });
  }

  private startCountdown(): void {
    this.countdownReset$.next();
    this.updatePickTimeDisplay();
    if (!this.currentPick()?.skipTime) return;

    interval(COUNTDOWN_TICK_MS)
      .pipe(
        takeUntil(this.countdownReset$),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updatePickTimeDisplay());
  }

  private updatePickTimeDisplay(): void {
    this.clockNow.set(Date.now());
    const pick = this.currentPick();
    if (!pick?.skipTime) {
      this.pickTimeDisplay.set(null);
      return;
    }
    const now = Date.now();
    const until = pausedUntil(now, pick.pauses);
    if (until !== null) {
      const time = new Date(until).toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
      });
      this.pickTimeDisplay.set(`paused until ${time}`);
      return;
    }
    const diffMs = activeMsLeft(now, new Date(pick.skipTime).getTime(), pick.pauses);
    this.pickTimeDisplay.set(
      diffMs > 0 ? `${formatCountdown(diffMs)} left` : 'out of time',
    );
  }

  private resetPendingEdits(): void {
    this.editingKey.set(null);
    this.pendingKey.set(null);
    this.orderSaving.set(false);
  }

  private applyPoolDetails(data: PoolDetails): void {
    this.teams.set(data.teams);
    this.status.set(data.status);
    this.noTimer.set(data.noTimer);
    this.roundSeats.set(data.roundSeats ?? []);
    this.teamOrder.set(data.teamOrder);
    this.currentPick.set(data.currentPick);
    this.canDraftCounts.set(data.canDraftCounts ?? {});
    this.stuckTeams.set(data.stuckTeams ?? []);
    this.useRandomSeeding.set(data.useRandomSeeding);
    this.orderDrawnAt.set(data.orderDrawnAt ?? null);
    this.orderRevealAt.set(data.orderRevealAt ?? null);
    this.autoStart.set(data.autoStart ?? null);
    this.pauseMode.set(data.pauseMode ?? 'off');
    this.clockMode.set(data.clockMode ?? 'turn');
    this.settings.set({
      name: data.poolName,
      channelId: data.channelId ?? '',
      orderProgression: data.orderProgression,
      sequentialTurns: data.sequentialTurns,
      picksVisibleTo: data.picksVisibleTo,
      allowDuplicates: data.allowDuplicates,
      allowRemovals: data.allowRemovals,
    });
  }

  private showError(message: string, error: unknown): void {
    const reason = apiErrorMessage(error, '');
    this.notificationService.show(
      reason ? `${message} ${reason}` : message,
      'error',
    );
  }
}
