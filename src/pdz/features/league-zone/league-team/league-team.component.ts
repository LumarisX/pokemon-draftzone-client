import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LEAGUE_ZONE_PATH, profileLink } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  CoachEditDialogComponent,
  CoachEditDialogData,
  CoachEditDialogResult,
} from '@pdz/features/league-zone/dialogs/coach-edit-dialog/coach-edit-dialog.component';
import {
  TeamEditDialogComponent,
  TeamEditDialogData,
  TeamEditDialogResult,
} from '@pdz/features/league-zone/dialogs/team-edit-dialog/team-edit-dialog.component';
import {
  DropReasonDialogComponent,
  DropReasonDialogData,
  DropReasonDialogResult,
} from '@pdz/features/league-zone/dialogs/drop-reason-dialog/drop-reason-dialog.component';
import {
  LeagueTradeWidgetComponent,
  TradeSummary,
} from '@pdz/features/league-zone/league-widgets/league-trade-widget/league-trade-widget.component';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  getLogoUrl,
  getTeamLogoSrc,
} from '@pdz/features/league-zone/league.util';
import { MatchupCardSlot } from '@pdz/features/league-zone/matchup-card/matchup-card.model';
import { matchTimeText } from '@pdz/features/league-zone/matchup-card/matchup-card.model';
import { scheduleMatchupToCard } from '@pdz/features/league-zone/matchup-card/schedule-matchup.adapter';
import { orderForViewer } from '@pdz/core/utils/versus';
import {
  MatchupComponent,
  MatchupTeam,
} from '@pdz/shared/data/matchup/matchup.component';
import { formatExactTime } from '@pdz/shared/time/timezone';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import {
  identityPayload,
  sameIdentity,
} from '@pdz/features/league-zone/team-identity/team-identity.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import {
  TeamRosterComponent,
  TeamRosterLine,
} from '@pdz/shared/data/team-roster/team-roster.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { TeamAchievementsComponent } from './team-achievements/team-achievements.component';
import { TeamSeasonComponent } from './team-season/team-season.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { catchError, interval, map, of, startWith } from 'rxjs';
import { distinctUntilChanged, finalize } from 'rxjs/operators';
import {
  TradeProposeDialogComponent,
  TradeProposeDialogData,
  TradeProposeDialogResult,
} from './trade-propose-dialog/trade-propose-dialog.component';

const CLOCK_TICK_MS = 30_000;

type UpNext = {
  round: string;
  when: string | null;
  exactTime: string | null;
  team1: MatchupTeam;
  team2: MatchupTeam;
  viewLink: string[] | null;
  breakdownLink: string[] | null;
};

function upNextTeam(slot: MatchupCardSlot): MatchupTeam {
  return {
    name: slot.name,
    logo: getTeamLogoSrc(slot.logo),
    coach: slot.coach,
    link: slot.link,
    pending: slot.pending,
  };
}

@Component({
  selector: 'pdz-league-team',
  imports: [
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    IconComponent,
    LeagueTradeWidgetComponent,
    MatchupComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    SkeletonLayoutComponent,
    PageComponent,
    PageHeaderComponent,
    RecordComponent,
    SectionComponent,
    RouterLink,
    TeamAchievementsComponent,
    TeamRosterComponent,
    TeamSeasonComponent,
    TooltipDirective,
  ],
  templateUrl: './league-team.component.html',
  styleUrl: './league-team.component.scss',
})
export class LeagueTeamComponent implements OnInit {
  protected readonly profileLink = profileLink;
  private readonly leagueService = inject(LeagueZoneService);
  private readonly route = inject(ActivatedRoute);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tradeWidget = viewChild(LeagueTradeWidgetComponent);

  readonly teamData = signal<League.LeagueTeam | null>(null);
  readonly saving = signal(false);
  readonly saveError = signal('');
  readonly teamLoadFailed = signal(false);

  protected readonly scheduleRounds = signal<League.ScheduleRound[] | null>(
    null,
  );
  protected readonly currentRoundIndex = signal(0);
  protected readonly noWeeks = signal(false);

  private readonly now = toSignal(
    interval(CLOCK_TICK_MS).pipe(
      startWith(0),
      map(() => new Date()),
    ),
    { initialValue: new Date() },
  );

  readonly coachCurrentTime = computed(() => {
    const timezone = this.teamData()?.timezone;
    if (!timezone) return '';
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(this.now());
    } catch {
      return timezone;
    }
  });

  readonly logoSrc = computed(() => getLogoUrl(this.teamData()?.logo));

  private readonly tournamentBase = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.leagueService.leagueSlug(),
    'tournaments',
    this.leagueService.tournamentSlug(),
  ]);

  readonly teamsLink = computed(() => [...this.tournamentBase(), 'teams']);

  readonly tradeCount = signal<number | null>(null);
  private readonly tradeSettings = signal<League.TradeSettings | undefined>(
    undefined,
  );
  readonly tradingAllowed = computed(() => {
    const settings = this.tradeSettings();
    return !settings || settings.teams || settings.freeAgents;
  });

  readonly upNext = computed<UpNext | null>(() => {
    const team = this.teamData();
    const rounds = this.scheduleRounds();
    if (!team || !rounds || team.tournamentCompleted) return null;
    const base = this.tournamentBase().map((part) => part ?? '');
    for (const round of rounds.slice(this.currentRoundIndex())) {
      for (const stage of round.stages) {
        for (const matchup of stage.matchups) {
          const mySide =
            matchup.team1.slug === team.slug
              ? 'side1'
              : matchup.team2.slug === team.slug
                ? 'side2'
                : null;
          if (!mySide || matchup.winner) continue;
          const card = scheduleMatchupToCard(
            matchup,
            base,
            round.matchDeadline,
          );
          const sides = orderForViewer(card.slots[0], card.slots[1], mySide);
          const known = !card.slots.some((slot) => slot.pending);
          return {
            round: round.name,
            when: card.when
              ? matchTimeText(card.when, card.late)
              : known
                ? 'Not Scheduled'
                : null,
            exactTime: card.when?.exact
              ? formatExactTime(card.when.date)
              : null,
            team1: upNextTeam(sides.team1.value),
            team2: upNextTeam(sides.team2.value),
            viewLink: card.viewLink,
            breakdownLink: card.breakdownLink,
          };
        }
      }
    }
    return null;
  });

  readonly poolLink = computed(() => {
    const pool = this.teamData()?.pool;
    return pool
      ? [...this.tournamentBase(), 'pools', pool.poolSlug, 'draft']
      : null;
  });

  readonly rosterLines = computed<TeamRosterLine[]>(() =>
    (this.teamData()?.draft ?? []).map((pokemon) => ({
      pokemon,
      brought: pokemon.record?.brought ?? 0,
      kills: pokemon.record?.kills ?? 0,
      deaths: pokemon.record?.deaths ?? 0,
      cost: pokemon.cost,
      types: pokemon.types ?? [],
      offList: pokemon.missingFromTierList,
    })),
  );

  private readonly rosterCost = computed(() =>
    (this.teamData()?.draft ?? []).reduce(
      (sum, pokemon) => sum + pokemon.cost,
      0,
    ),
  );

  ngOnInit(): void {
    this.route.paramMap
      .pipe(
        map((params) => params.get('teamSlug')),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.teamData.set(null);
        this.retryTeam();
        this.loadSchedule();
      });
  }

  async toggleMySeason(): Promise<void> {
    const team = this.teamData();
    const leagueSlug = this.leagueService.leagueSlug();
    const tournamentSlug = this.leagueService.tournamentSlug();
    if (!team?.isCoach || !leagueSlug || !tournamentSlug) return;

    const completing = !team.completedForMe;
    if (completing) {
      const confirmed = await this.dialogs.confirm('Mark season completed?', {
        message:
          'This season moves to Completed on your profile. Only you see the change, and you can reopen it any time.',
        confirmLabel: 'Mark Completed',
      });
      if (!confirmed) return;
    }

    this.saving.set(true);
    const request = completing
      ? this.leagueService.completeMySeason(leagueSlug, tournamentSlug)
      : this.leagueService.reopenMySeason(leagueSlug, tournamentSlug);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () =>
        this.teamData.update((current) =>
          current ? { ...current, completedForMe: completing } : current,
        ),
      error: () =>
        this.saveError.set(
          completing
            ? 'Could not mark this season completed.'
            : 'Could not reopen this season.',
        ),
    });
  }

  async leaveTournament(): Promise<void> {
    if (!this.teamData()?.canLeave) return;
    const result = await this.dialogs.open<
      DropReasonDialogComponent,
      DropReasonDialogResult,
      DropReasonDialogData
    >(DropReasonDialogComponent, {
      heading: 'Leave This Tournament?',
      size: 'sm',
      data: {
        message: 'To come back, ask to rejoin while sign-ups are open.',
        confirmLabel: 'Leave Tournament',
        cancelLabel: 'Stay',
      },
    }).closed;
    if (!result) return;

    this.saving.set(true);
    this.leagueService
      .leaveTournament(result.reason)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () =>
          this.teamData.update((current) =>
            current ? { ...current, dropped: true, canLeave: false } : current,
          ),
        error: (err) =>
          this.toast.error(
            apiErrorMessage(err, 'Could not leave the tournament.'),
          ),
      });
  }

  async openTeamEdit(): Promise<void> {
    const team = this.teamData();
    if (!team?.canEditTeam && !team?.canManageTeam) return;

    const result = await this.dialogs.open<
      TeamEditDialogComponent,
      TeamEditDialogResult,
      TeamEditDialogData
    >(TeamEditDialogComponent, {
      heading: 'Edit Team Info',
      size: 'lg',
      data: {
        baseName: team.baseName ?? team.name,
        logo: team.logo ?? null,
        showSaved: !!team.canEditTeam,
      },
    }).closed;

    if (result) this.saveTeamEdit(team, result);
  }

  unlockTeamName(): void {
    const team = this.teamData();
    if (!team?.canManageTeam || !team.nameLocked || !team.slug) return;

    this.saving.set(true);
    this.saveError.set('');
    this.leagueService
      .unlockTeamName(team.slug)
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () =>
          this.patchTeam({
            nameLocked: false,
            canEditTeam: team.isCoach && !team.tournamentCompleted,
          }),
        error: (error) =>
          this.saveError.set(
            apiErrorMessage(error, 'Could not unlock the team name.'),
          ),
      });
  }

  async openCoachEdit(): Promise<void> {
    const team = this.teamData();
    if (!team?.isCoach) return;

    const result = await this.dialogs.open<
      CoachEditDialogComponent,
      CoachEditDialogResult,
      CoachEditDialogData
    >(CoachEditDialogComponent, {
      heading: 'Edit Coach Info',
      data: {
        name: team.coach,
        gameName: team.gameName ?? '',
        timezone: team.timezone ?? '',
      },
    }).closed;

    if (result) this.saveCoachEdit(team, result);
  }

  async openTradePropose(): Promise<void> {
    const team = this.teamData();
    if (!team?.isCoach) return;

    const result = await this.dialogs.open<
      TradeProposeDialogComponent,
      TradeProposeDialogResult,
      TradeProposeDialogData
    >(TradeProposeDialogComponent, {
      heading: 'New Trade',
      size: 'lg',
      data: {
        teamId: team.id,
        teamName: team.name,
        roster: team.draft,
        rosterCost: this.rosterCost(),
        pointTotal: team.pointTotal,
      },
    }).closed;

    if (result) this.submitTrade(team.id, result);
  }

  private patchTeam(patch: Partial<League.LeagueTeam>): void {
    this.teamData.update((team) => (team ? { ...team, ...patch } : team));
  }

  protected retryTeam(): void {
    this.teamLoadFailed.set(false);
    this.loadTeam();
  }

  protected onTrades(summary: TradeSummary): void {
    this.tradeCount.set(summary.total);
    this.tradeSettings.set(summary.settings);
  }

  protected loadTeam(): void {
    this.leagueService
      .getTeam()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.teamData.set(data),
        error: () => this.teamLoadFailed.set(true),
      });
  }

  private loadSchedule(): void {
    this.leagueService
      .getSchedule()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.scheduleRounds.set(data.rounds);
          this.noWeeks.set(data.weekCount === 0);
          this.currentRoundIndex.set(Math.max(data.currentRoundIndex, 0));
        },
        error: () => this.scheduleRounds.set([]),
      });
  }

  private submitTrade(teamId: string, result: TradeProposeDialogResult): void {
    this.saving.set(true);
    this.saveError.set('');

    this.leagueService
      .sendTrade({
        side1: { team: teamId, pokemon: result.send },
        side2: { team: result.partnerId, pokemon: result.receive },
        roundIndex: result.roundIndex,
        asCoach: true,
      })
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ status }) => {
          this.tradeWidget()?.reload();
          if (status === 'APPROVED') this.loadTeam();
        },
        error: (error) =>
          this.toast.error(apiErrorMessage(error, 'Could not submit the trade.')),
      });
  }

  private saveTeamEdit(
    team: League.LeagueTeam,
    result: TeamEditDialogResult,
  ): void {
    if (!team.slug) return;
    const current = { name: team.baseName ?? team.name, logo: team.logo ?? null };
    if (sameIdentity(result, current)) return;

    this.saving.set(true);
    this.saveError.set('');

    this.leagueService
      .updateTeam(team.slug, identityPayload(result))
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (saved) =>
          this.patchTeam({
            name: saved.teamName,
            baseName: saved.baseName,
            logo: saved.logo ?? undefined,
            nameLocked: saved.nameLocked,
            canEditTeam: saved.nameLocked ? false : team.canEditTeam,
          }),
        error: (error) =>
          this.saveError.set(apiErrorMessage(error, 'Could not save team info.')),
      });
  }

  private saveCoachEdit(
    team: League.LeagueTeam,
    result: CoachEditDialogResult,
  ): void {
    if (!team.coachId) return;

    this.saving.set(true);
    this.saveError.set('');

    this.leagueService
      .updateCoachProfile(team.coachId, result)
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ name }) =>
          this.patchTeam({
            coach: name,
            gameName: result.gameName,
            timezone: result.timezone,
          }),
        error: (error) =>
          this.saveError.set(apiErrorMessage(error, 'Could not save coach info.')),
      });
  }

}
