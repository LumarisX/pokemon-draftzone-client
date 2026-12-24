import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DataService } from '@pdz/core/services/data.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { podiumPlaces } from '@pdz/features/league-zone/hall-of-fame/final-placements';
import { injectLeagueSignedIn } from '@pdz/features/league-zone/league-viewer';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League, TradeLog } from '@pdz/features/league-zone/league.interface';
import {
  getLeagueLogoUrl,
  getTeamLogoSrc,
} from '@pdz/features/league-zone/league.util';
import { SupportAskComponent } from '@pdz/features/pages/support/support-ask/support-ask.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import {
  PodiumComponent,
  PodiumPlace,
} from '@pdz/shared/data/podium/podium.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SkeletonComponent } from '@pdz/shared/data/skeleton/skeleton.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { catchError, debounceTime, merge, of, switchMap } from 'rxjs';
import { DRAFT_EVENTS } from '../tournament-pools/pool-clock';
import { DraftLiveComponent } from './draft-live/draft-live.component';
import { FeaturedMatchComponent } from './featured-match/featured-match.component';
import { QuickLinksComponent } from './quick-links/quick-links.component';
import { RoundMatchesComponent } from './round-matches/round-matches.component';
import { SeasonTrackComponent } from './season-track/season-track.component';
import { StandingsPreviewComponent } from './standings-preview/standings-preview.component';
import { TopPokemonComponent } from './top-pokemon/top-pokemon.component';
import {
  Schedule,
  featuredMatch,
  finalPreview,
  hasResults,
  playRules,
  quickLinks,
  recentTrades,
  roundViews,
  seasonStage,
  seasonTrack,
  signUpIsOpen,
  standingsPreview,
  startingRound,
  teamStandings,
  topPokemon,
} from './tournament-landing.model';

const TEAM_ROWS = 12;

type Loaded<T> = T | null | undefined;

@Component({
  selector: 'pdz-tournament-landing',
  templateUrl: './tournament-landing.component.html',
  styleUrl: './tournament-landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    DraftLiveComponent,
    EmptyStateComponent,
    FeaturedMatchComponent,
    IconComponent,
    PageComponent,
    PageHeaderComponent,
    PodiumComponent,
    QuickLinksComponent,
    RoundMatchesComponent,
    SeasonTrackComponent,
    SectionComponent,
    SkeletonComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
    StandingsPreviewComponent,
    SupportAskComponent,
    TeamComponent,
    TooltipDirective,
    TopPokemonComponent,
  ],
})
export class TournamentLandingComponent implements OnInit {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly data = inject(DataService);
  private readonly eventStream = inject(EventStreamService);
  private readonly signedIn$ = injectLeagueSignedIn();
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly info = signal<League.LeagueInfo | null>(null);
  protected readonly infoFailed = signal(false);
  protected readonly leagueName = signal<string | null>(null);
  protected readonly profile = signal<League.CoachProfile | null>(null);
  private readonly profileLoaded = signal(false);
  protected readonly withdrawing = signal(false);

  protected readonly schedule = signal<Loaded<Schedule>>(undefined);
  protected readonly standings =
    signal<Loaded<League.StandingsResponse>>(undefined);
  protected readonly pools = signal<Loaded<League.PoolOverview[]>>(undefined);
  protected readonly teams = signal<Loaded<League.LeagueTeam[]>>(undefined);
  protected readonly trades = signal<TradeLog[]>([]);
  private readonly placements =
    signal<Loaded<League.FinalPlacement[]>>(undefined);

  private readonly openedAt = Date.now();
  protected readonly now = signal(this.openedAt);

  protected readonly getTournamentLogoUrl = getLeagueLogoUrl;
  protected readonly logoSrc = getTeamLogoSrc;

  protected readonly tournamentBase = computed(() => {
    const leagueSlug = this.leagueService.leagueSlug();
    const tournamentSlug = this.leagueService.tournamentSlug();
    if (!leagueSlug || !tournamentSlug) return [];
    return ['/', LEAGUE_ZONE_PATH, leagueSlug, 'tournaments', tournamentSlug];
  });

  protected readonly leagueLink = computed(() => {
    const leagueSlug = this.leagueService.leagueSlug();
    return leagueSlug ? ['/', LEAGUE_ZONE_PATH, leagueSlug] : [];
  });

  protected readonly stage = computed(() => {
    const info = this.info();
    return info ? seasonStage(info) : null;
  });

  protected readonly track = computed(() => {
    const info = this.info();
    return info ? seasonTrack(info, this.schedule(), this.now()) : [];
  });

  private readonly formats = toSignal(
    this.data.getFormats().pipe(catchError(() => of([]))),
    { initialValue: [] },
  );
  private readonly rulesets = toSignal(
    this.data.getRulesets().pipe(catchError(() => of([]))),
    { initialValue: [] },
  );

  protected readonly playRules = computed(() => {
    const info = this.info();
    return info ? playRules(info, this.formats(), this.rulesets()) : [];
  });

  protected readonly playing = computed(
    () => this.stage() === 'season' || this.stage() === 'final',
  );

  protected readonly started = computed(
    () => this.stage() === 'final' || hasResults(this.schedule()),
  );

  protected readonly featured = computed(() => {
    const schedule = this.schedule();
    const standings = this.standings();
    if (!schedule || standings === undefined || !this.profileLoaded())
      return undefined;
    return featuredMatch(
      schedule,
      teamStandings(standings),
      this.tournamentBase(),
      this.profile(),
      this.openedAt,
    );
  });

  protected readonly rounds = computed(() => {
    const schedule = this.schedule();
    return schedule
      ? roundViews(schedule, this.tournamentBase(), this.profile())
      : [];
  });

  protected readonly startRound = computed(() => {
    const schedule = this.schedule();
    return schedule ? startingRound(schedule) : 0;
  });

  protected readonly podiumLoading = computed(
    () => this.stage() === 'final' && this.placements() === undefined,
  );

  protected readonly podium = computed((): PodiumPlace[] => {
    const placements = this.placements();
    if (!placements?.length) return [];
    const base = this.tournamentBase();
    return podiumPlaces(placements, (teamSlug) =>
      base.length ? [...base, 'teams', teamSlug] : [],
    );
  });

  protected readonly askForSupport = computed(
    () =>
      !!this.profile()?.teamId &&
      !isDemoLeague(this.leagueService.leagueSlug()),
  );

  protected readonly standingsGroups = computed(() => {
    const placements = this.placements();
    const base = this.tournamentBase();
    if (placements?.length)
      return finalPreview(placements, base, this.profile());
    const standings = this.standings();
    return standings ? standingsPreview(standings, base, this.profile()) : [];
  });

  protected readonly topPokemon = computed(() => {
    const standings = this.standings();
    return standings ? topPokemon(standings, this.tournamentBase()) : [];
  });

  protected readonly shownTeams = computed(() =>
    (this.teams() ?? []).slice(0, TEAM_ROWS),
  );

  protected readonly teamsDrafted = computed(() =>
    (this.teams() ?? []).some((team) => team.draft.length || team.pickCount),
  );

  protected readonly quickLinks = computed(() => {
    const info = this.info();
    return info ? quickLinks(info, this.tournamentBase()) : [];
  });

  protected readonly application = computed(() => {
    const status = this.profile()?.status;
    if (status === 'pending') return 'Applied';
    if (status === 'waitlisted') return 'Waitlisted';
    return null;
  });

  protected readonly dropped = computed(
    () => this.profile()?.status === 'dropped',
  );

  protected rejoin(): void {
    this.withdrawing.set(true);
    this.leagueService
      .rejoinTournament()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ status }) => {
          this.withdrawing.set(false);
          this.profile.update((current) =>
            current ? { ...current, status, canRejoin: false } : current,
          );
        },
        error: (err) => {
          this.withdrawing.set(false);
          this.toast.error(apiErrorMessage(err, 'Could not ask to rejoin.'));
        },
      });
  }

  protected readonly withdrawBlocked = computed(() => {
    const phase = this.info()?.phase;
    return phase === 'signups' || phase === 'roster-locked'
      ? null
      : 'Sign-ups are over, so ask an organizer.';
  });

  protected async withdraw(): Promise<void> {
    const confirmed = await this.dialogs.confirm('Withdraw Your Sign-Up?', {
      message: 'You can sign up again while sign-ups are open.',
      confirmLabel: 'Withdraw',
      confirmColor: 'danger',
    });
    if (!confirmed) return;

    this.withdrawing.set(true);
    this.leagueService
      .withdrawSignUp()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.withdrawing.set(false);
          this.profile.update((current) =>
            current?.teamId
              ? { ...current, status: 'dropped', canRejoin: true }
              : null,
          );
        },
        error: (err) => {
          this.withdrawing.set(false);
          this.toast.error(
            apiErrorMessage(err, 'Could not withdraw your sign-up.'),
          );
        },
      });
  }

  protected readonly signUpOpen = computed(() => {
    const info = this.info();
    return !!info && signUpIsOpen(info, this.now());
  });

  ngOnInit(): void {
    const tick = setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(tick));

    this.leagueService
      .getLeagueInfo()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (info) => {
          this.info.set(info);
          this.loadStage(info);
        },
        error: () => this.infoFailed.set(true),
      });

    this.leagueService
      .getLeague()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null)),
      )
      .subscribe((league) => this.leagueName.set(league?.name ?? null));

    this.signedIn$
      .pipe(
        switchMap((isAuthenticated) =>
          isAuthenticated
            ? this.leagueService
                .getCoachData({ suppressStatuses: [404] })
                .pipe(catchError(() => of(null)))
            : of(null),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((profile) => {
        this.profile.set(profile);
        this.profileLoaded.set(true);
      });
  }

  private loadStage(info: League.LeagueInfo): void {
    const stage = seasonStage(info);
    if (stage === 'signups' || stage === 'draft') this.loadTeams();
    if (stage === 'draft') this.followDraft();
    if (stage === 'season' || stage === 'final') {
      this.loadSchedule();
      this.loadStandings();
      this.loadTrades();
    }
    if (stage === 'final') this.loadFinalPlacements(info.tournamentSlug);
  }

  protected loadSchedule(): void {
    this.schedule.set(undefined);
    this.leagueService
      .getSchedule()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (schedule) => {
          this.schedule.set(schedule);
          if (!this.started()) this.loadTeams();
        },
        error: () => this.schedule.set(null),
      });
  }

  protected loadStandings(): void {
    this.standings.set(undefined);
    this.leagueService
      .getStandings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (standings) => this.standings.set(standings),
        error: () => this.standings.set(null),
      });
  }

  protected loadTeams(): void {
    this.teams.set(undefined);
    this.leagueService
      .getTeamsByPool()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ pools }) =>
          this.teams.set(
            pools
              .flatMap((pool) => pool.teams)
              .filter((team) => !team.dropped),
          ),
        error: () => this.teams.set(null),
      });
  }

  private loadTrades(): void {
    this.leagueService
      .getTrades()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null)),
      )
      .subscribe((data) => this.trades.set(recentTrades(data?.rounds ?? [])));
  }

  private followDraft(): void {
    this.loadPools();
    merge(
      ...DRAFT_EVENTS.map((event) => this.eventStream.on(event)),
      this.eventStream.reconnected(),
    )
      .pipe(debounceTime(500), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadPools());
  }

  protected loadPools(): void {
    this.leagueService
      .getDraftOverview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ pools }) => this.pools.set(pools),
        error: () => {
          if (!this.pools()) this.pools.set(null);
        },
      });
  }

  private loadFinalPlacements(tournamentSlug: string): void {
    this.leagueService
      .getFinalPlacements(tournamentSlug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null)),
      )
      .subscribe((placements) => this.placements.set(placements));
  }
}
