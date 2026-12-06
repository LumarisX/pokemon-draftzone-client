import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  LOCALE_ID,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  FIND_PATH,
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { map, Observable, Subscription } from 'rxjs';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { injectCanCreateLeague } from '../hosting-access';
import { LeagueZoneService } from '../league-zone.service';
import { League } from '../league.interface';
import { getLeagueLogoUrl } from '../league.util';

type StatusFilter = 'all' | 'signups' | 'drafting' | 'season';

type Scope = 'all' | 'mine';

const SEPARATOR = ' · ';

@Component({
  selector: 'pdz-league-directory',
  imports: [
    FormsModule,
    RouterLink,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
    TeamComponent,
  ],
  templateUrl: './league-directory.component.html',
  styleUrl: './league-directory.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueDirectoryComponent {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canCreateLeague = injectCanCreateLeague();
  protected readonly newLeagueLink = ['/', LEAGUE_ZONE_PATH, 'new'];
  protected readonly findLink = ['/', LEAGUE_ZONE_PATH, FIND_PATH];
  protected readonly trackLink = draftLinks('').create;

  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);
  private loading: Subscription | null = null;

  protected readonly scope: Scope =
    inject(ActivatedRoute).snapshot.data['scope'] === 'mine' ? 'mine' : 'all';
  protected readonly all = signal<League.DirectoryLeague[] | null>(null);
  private readonly external = signal<League.DirectoryExternal[]>([]);

  protected readonly externalLeagues = computed(() =>
    this.external().map((tournament) => ({
      ...tournament,
      link: draftLinks(tournament.slug).page,
      details: [tournament.format, tournament.ruleset]
        .filter((part) => !!part)
        .join(SEPARATOR),
    })),
  );
  protected readonly failed = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<StatusFilter>('all');

  protected readonly leagues = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const filter = this.filter();
    return (this.all() ?? [])
      .filter(
        (league) =>
          filter === 'all' ||
          league.tournaments.some((tournament) => tournament.status === filter),
      )
      .filter(
        (league) =>
          !needle ||
          [
            league.name,
            ...league.tournaments.flatMap((tournament) => [
              tournament.name,
              tournament.format ?? '',
              tournament.ruleset ?? '',
            ]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(needle),
      )
      .map((league) => {
        const link = ['/', LEAGUE_ZONE_PATH, league.leagueSlug];
        return {
          ...league,
          link,
          logoSrc: getLeagueLogoUrl(league.logo ?? undefined),
          tournaments: league.tournaments.map((tournament) => {
            const base = [...link, TOURNAMENTS_PATH, tournament.tournamentSlug];
            return {
              ...tournament,
              link: base,
              teamLink: tournament.teamSlug
                ? [...base, 'teams', tournament.teamSlug]
                : null,
              manageLink: league.role
                ? [...base, LEAGUE_ZONE_MANAGE_PATH]
                : null,
              signUpLink:
                tournament.status === 'signups' &&
                !tournament.teamSlug &&
                !tournament.applied
                  ? [...base, 'sign-up']
                  : null,
              details: [
                tournament.format,
                tournament.ruleset,
                this.statusText(tournament),
              ]
                .filter((part) => !!part)
                .join(SEPARATOR),
            };
          }),
        };
      });
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.all.set(null);
    this.loading?.unsubscribe();
    const directory: Observable<League.MyDirectory> =
      this.scope === 'mine'
        ? this.leagueService.getMyDirectory()
        : this.leagueService
            .getDirectory()
            .pipe(map(({ leagues }) => ({ leagues, external: [] })));
    this.loading = directory
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ leagues, external }) => {
          this.external.set(external);
          this.all.set(leagues);
        },
        error: () => this.failed.set(true),
      });
  }

  protected setFilter(value: StatusFilter | undefined): void {
    this.filter.set(value ?? 'all');
  }

  protected open(event: MouseEvent, link: string[]): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    this.router.navigate(link);
  }

  private statusText(tournament: League.DirectoryTournament): string {
    switch (tournament.status) {
      case 'signups':
        return tournament.signUpDeadline
          ? `Sign-ups close ${this.day(tournament.signUpDeadline)}`
          : 'Signing up';
      case 'drafting':
        return 'Drafting';
      case 'season':
        return 'In season';
      case 'upcoming':
        return tournament.draftStart &&
          new Date(tournament.draftStart).getTime() > Date.now()
          ? `Draft starts ${this.day(tournament.draftStart)}`
          : 'Upcoming';
      case 'between':
        return 'No active tournament';
    }
  }

  private day(value: string): string {
    return formatDate(value, 'MMM d', this.locale);
  }
}
