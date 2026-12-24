import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  LOCALE_ID,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  LEAGUE_HALL_OF_FAME_PATH,
  LEAGUE_ORGANIZERS_PATH,
  LEAGUE_ZONE_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';
import { demoViewOf } from '@pdz/core/demo/demo-league';
import { DemoStartComponent } from '@pdz/features/league-zone/demo-start/demo-start.component';
import { LeagueCardHeadComponent } from '@pdz/features/league-zone/league-card/league-card-head.component';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  discordInviteUrl,
  getLeagueLogoUrl,
  getTeamLogoSrc,
} from '@pdz/features/league-zone/league.util';
import {
  tournamentLinks,
  tournamentStatusText,
} from '@pdz/features/league-zone/tournament-status';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { catchError, of, switchMap } from 'rxjs';

const SEPARATOR = ' · ';

const CURRENT_ORDER: League.DirectoryStatus[] = [
  'signups',
  'drafting',
  'season',
  'upcoming',
];

@Component({
  selector: 'pdz-league-landing',
  templateUrl: './league-landing.component.html',
  styleUrl: './league-landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    ChipComponent,
    DemoStartComponent,
    EmptyStateComponent,
    LeagueCardHeadComponent,
    SkeletonLayoutComponent,
    PageComponent,
    PageHeaderComponent,
    SectionComponent,
    TeamComponent,
    TeamLogoComponent,
  ],
})
export class LeagueLandingComponent {
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private readonly rulesets = inject(RulesetLabels);

  readonly getLogoUrl = getLeagueLogoUrl;
  readonly organizersPath = LEAGUE_ORGANIZERS_PATH;
  readonly hallOfFamePath = LEAGUE_HALL_OF_FAME_PATH;

  private readonly leagues = inject(LeagueZoneService);

  readonly league = toSignal(
    toObservable(this.leagues.leagueSlug).pipe(
      switchMap((slug) =>
        this.leagues.getLeague(slug).pipe(catchError(() => of(null))),
      ),
    ),
  );

  protected readonly demoView = computed(() =>
    demoViewOf(this.league()?.leagueSlug),
  );

  private readonly rows = computed(() => {
    const league = this.league();
    if (!league) return [];
    const leagueLogo = getLeagueLogoUrl(league.logo) ?? null;
    return league.tournaments.map((tournament, index) => {
      const link = [
        '/',
        LEAGUE_ZONE_PATH,
        league.leagueSlug,
        TOURNAMENTS_PATH,
        tournament.tournamentSlug,
      ];
      return {
        tournament,
        index,
        link,
        logo: getLeagueLogoUrl(tournament.logo) ?? leagueLogo,
        ...tournamentLinks(link, tournament, league.role),
      };
    });
  });

  readonly current = computed(() =>
    this.rows()
      .filter((row) => row.tournament.phase !== 'completed')
      .map((row) => ({
        ...row,
        title: [{ label: row.tournament.name, link: row.link }],
        discordUrl: discordInviteUrl(row.tournament.discord),
        details: [
          row.tournament.format,
          this.rulesets.label(row.tournament.ruleset),
          row.tournament.announced
            ? tournamentStatusText(row.tournament, this.locale)
            : 'Setup',
        ]
          .filter((part) => !!part)
          .join(SEPARATOR),
      }))
      .sort(
        (a, b) =>
          Number(a.tournament.announced === false) -
            Number(b.tournament.announced === false) ||
          CURRENT_ORDER.indexOf(a.tournament.status) -
            CURRENT_ORDER.indexOf(b.tournament.status) ||
          b.index - a.index,
      ),
  );

  readonly past = computed(() =>
    this.rows()
      .filter((row) => row.tournament.phase === 'completed')
      .map((row) => ({
        ...row,
        details: [
          row.tournament.format,
          this.rulesets.label(row.tournament.ruleset),
          this.seasonDates(row.tournament),
        ]
          .filter((part) => !!part)
          .join(SEPARATOR),
        finishedAt: this.finishedAt(row.tournament),
        champion: row.tournament.champion
          ? {
              name: row.tournament.champion.name,
              logo: getTeamLogoSrc(row.tournament.champion.logo),
            }
          : null,
      }))
      .sort((a, b) => b.finishedAt - a.finishedAt || b.index - a.index),
  );

  readonly showHallOfFame = computed(() => this.past().length > 0);

  protected open(event: MouseEvent, link: readonly unknown[]): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(link);
  }

  private seasonDates(tournament: League.TournamentSummary): string | null {
    const start = tournament.seasonStart;
    const end = tournament.seasonEnd ?? tournament.completedAt;
    if (!start) return null;
    const from = formatDate(start, 'MMM y', this.locale);
    if (!end) return from;
    const to = formatDate(end, 'MMM y', this.locale);
    return from === to ? from : `${from} – ${to}`;
  }

  private finishedAt(tournament: League.TournamentSummary): number {
    const value =
      tournament.completedAt ?? tournament.seasonEnd ?? tournament.seasonStart;
    return value ? new Date(value).getTime() : 0;
  }
}
