import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  takeUntilDestroyed,
  toObservable,
  toSignal,
} from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import {
  LEAGUE_ZONE_PATH,
  STANDINGS_PATH,
  STANDINGS_POKEMON_PATH,
} from '@pdz/core/route-paths';
import { AuthService } from '@pdz/core/services/auth0.service';
import { podiumPlaces } from '@pdz/features/league-zone/hall-of-fame/final-placements';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { PowerRankingsService } from '@pdz/features/league-zone/power-rankings/power-rankings.service';
import { waitingMessage } from '@pdz/features/league-zone/tournament-milestones';
import {
  PodiumComponent,
  PodiumPlace,
} from '@pdz/shared/data/podium/podium.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import {
  PageSection,
  PageSectionsComponent,
} from '@pdz/shared/layout/page-sections/page-sections.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { TabNavLinkComponent } from '@pdz/shared/layout/tab-nav/tab-nav-link.component';
import { TabNavComponent } from '@pdz/shared/layout/tab-nav/tab-nav.component';
import { catchError, map, of, switchMap } from 'rxjs';
import { FinalStandingsComponent } from './final-standings/final-standings.component';
import { PokemonStandingsComponent } from './pokemon-standings/pokemon-standings.component';
import {
  crowdMarks,
  latestPlayedRound,
  standingsStages,
} from './standings.model';
import { TeamStandingsComponent } from './team-standings/team-standings.component';

type StandingsView = 'teams' | 'pokemon';

type StandingsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: League.StandingsResponse };

@Component({
  selector: 'pdz-league-standings',
  imports: [
    EmptyStateComponent,
    FinalStandingsComponent,
    PageComponent,
    PageHeaderComponent,
    PageSectionsComponent,
    PodiumComponent,
    PokemonStandingsComponent,
    RouterLink,
    RouterLinkActive,
    SectionComponent,
    SkeletonLayoutComponent,
    TabNavComponent,
    TabNavLinkComponent,
    TeamStandingsComponent,
  ],
  templateUrl: './league-standings.component.html',
  styleUrl: './league-standings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueStandingsComponent {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly rankings = inject(PowerRankingsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  readonly view = toSignal(
    this.route.data.pipe(
      map((data): StandingsView =>
        data['standingsView'] === 'pokemon' ? 'pokemon' : 'teams',
      ),
    ),
    { initialValue: 'teams' as StandingsView },
  );

  readonly pokemonPath = STANDINGS_POKEMON_PATH;

  readonly state = signal<StandingsState>({ status: 'loading' });

  constructor() {
    this.load();
  }

  load(): void {
    this.state.set({ status: 'loading' });
    this.leagueService
      .getStandings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.state.set({ status: 'ready', data }),
        error: () => this.state.set({ status: 'error' }),
      });
  }

  private readonly data = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.data : null;
  });

  readonly crowd = toSignal(
    this.rankings.load().pipe(
      map((rankings) => crowdMarks(rankings)),
      catchError(() => of(null)),
    ),
    { initialValue: null },
  );

  private readonly profile = toSignal(
    this.auth.isAuthenticated$.pipe(
      switchMap((isAuthenticated) =>
        isAuthenticated
          ? this.leagueService
              .getCoachData({ suppressStatuses: [404] })
              .pipe(catchError(() => of(null)))
          : of(null),
      ),
    ),
    { initialValue: null },
  );

  readonly ownTeamId = computed(() => this.profile()?.teamId ?? null);

  readonly info = toSignal(
    this.leagueService.getLeagueInfo().pipe(catchError(() => of(null))),
    { initialValue: null },
  );

  readonly tournamentBase = computed(() => {
    const leagueSlug = this.leagueService.leagueSlug();
    const tournamentSlug = this.leagueService.tournamentSlug();
    if (!leagueSlug || !tournamentSlug) return null;
    return ['/', LEAGUE_ZONE_PATH, leagueSlug, 'tournaments', tournamentSlug];
  });

  readonly teamLinkBase = computed(() => {
    const base = this.tournamentBase();
    return base ? [...base, 'teams'] : null;
  });

  readonly finalPlacements = toSignal(
    toObservable(this.info).pipe(
      switchMap((info) =>
        info?.completedAt
          ? this.leagueService
              .getFinalPlacements(info.tournamentSlug)
              .pipe(catchError(() => of(null)))
          : of(null),
      ),
    ),
    { initialValue: null },
  );

  readonly hasFinal = computed(() => !!this.finalPlacements()?.length);

  readonly ownTeamSlug = computed(() => {
    const own = this.ownTeamId();
    if (!own) return null;
    for (const stage of this.stages()) {
      const team = stage.table.teams.find((entry) => entry.id === own);
      if (team?.teamSlug) return team.teamSlug;
    }
    return null;
  });

  readonly podium = computed((): PodiumPlace[] => {
    const final = this.finalPlacements();
    if (!final?.length) return [];
    const linkBase = this.teamLinkBase();
    return podiumPlaces(final, (teamSlug) =>
      linkBase ? [...linkBase, teamSlug] : [],
    );
  });

  readonly stages = computed(() => {
    const data = this.data();
    return data ? standingsStages(data) : [];
  });

  readonly rounds = computed(() => this.data()?.rounds ?? []);

  readonly latestRound = computed(() =>
    latestPlayedRound(this.stages().map((stage) => stage.table)),
  );

  readonly pokemonStandings = computed(
    () => this.data()?.views['all']?.pokemonStandings ?? [],
  );

  readonly allTeams = computed(
    () => this.data()?.views['all']?.teamStandings ?? null,
  );

  readonly headerDetail = computed(() => {
    const completedAt = this.info()?.completedAt;
    return completedAt
      ? `Completed ${new Date(completedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}`
      : null;
  });

  readonly sections = computed((): PageSection[] =>
    this.view() === 'pokemon'
      ? []
      : [
          ...(this.hasFinal()
            ? [{ id: 'final', label: 'Final Placements' }]
            : []),
          ...this.stages().map((stage) => ({
            id: `stage-${stage.id}`,
            label: stage.label,
          })),
        ],
  );

  readonly standingsLink = computed(() => {
    const base = this.tournamentBase();
    return base ? [...base, STANDINGS_PATH] : null;
  });

  readonly waitingText = computed(() =>
    waitingMessage('Standings appear once teams are placed.', this.info()),
  );
}
