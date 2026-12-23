import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { toApiError } from '@pdz/core/services/api-error';
import { NavContextService } from '@pdz/core/services/nav-context.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { TournamentNavComponent } from '@pdz/features/league-zone/tournaments/tournament-nav/tournament-nav.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  PAGE_SHELL,
  PageComponent,
} from '@pdz/shared/layout/page/page.component';
import { RouteEnterDirective } from '@pdz/shared/layout/route-enter.directive';
import { of } from 'rxjs';
import {
  catchError,
  distinctUntilChanged,
  filter,
  map,
  switchMap,
} from 'rxjs/operators';

export const PRIVATE_TOURNAMENT_CODE = 'TRN-036';

export interface UnavailableTournament {
  title: string;
  heading: string;
  message: string;
  leagueSlug: string;
}

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

@Component({
  selector: 'pdz-tournament-layout',
  templateUrl: './tournament-layout.component.html',
  styleUrl: './tournament-layout.component.scss',
  imports: [
    RouterOutlet,
    RouterLink,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
    RouteEnterDirective,
    TournamentNavComponent,
    ButtonComponent,
  ],
  providers: [{ provide: PAGE_SHELL, useValue: true }],
  host: {
    '(document:keydown.escape)': 'closeNav()',
  },
})
export class TournamentLayoutComponent {
  private router = inject(Router);
  private navContext = inject(NavContextService);

  private leagueService = inject(LeagueZoneService);

  readonly leagueZonePath = LEAGUE_ZONE_PATH;
  readonly navOpen = signal(false);
  readonly checking = signal(true);
  readonly unavailable = signal<UnavailableTournament | null>(null);

  constructor() {
    const tournamentKey = computed(
      () =>
        `${this.leagueService.leagueSlug() ?? ''}/${this.leagueService.tournamentSlug() ?? ''}`,
    );
    toObservable(tournamentKey)
      .pipe(
        distinctUntilChanged(),
        switchMap(() => {
          this.checking.set(true);
          return this.leagueService
            .getLeagueInfo({ suppressStatuses: [403, 404] })
            .pipe(
              map(() => null),
              catchError((err) => of(this.unavailableFrom(err))),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((unavailable) => {
        this.unavailable.set(unavailable);
        this.checking.set(false);
      });

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeNav());

    const drawer = {
      ariaLabel: 'Tournament navigation',
      isOpen: this.navOpen.asReadonly(),
      toggle: () => this.toggleNav(),
      close: () => this.closeNav(),
    };
    effect(() => {
      if (this.unavailable()) this.navContext.clear(drawer);
      else this.navContext.set(drawer);
    });
    inject(DestroyRef).onDestroy(() => this.navContext.clear(drawer));
  }

  private unavailableFrom(err: unknown): UnavailableTournament | null {
    const error = toApiError(err);
    if (error?.status === 404)
      return {
        title: 'Tournament',
        heading: "This tournament isn't available",
        message: "It may not be open yet, or the link is wrong.",
        leagueSlug: this.leagueService.leagueSlug() ?? '',
      };
    if (error?.code !== PRIVATE_TOURNAMENT_CODE) return null;
    const details = error.details ?? {};
    return {
      title: asText(details['tournamentName']) ?? 'Private Tournament',
      heading: 'This tournament is private',
      message: 'Ask an organizer for the invite link.',
      leagueSlug:
        asText(details['leagueSlug']) ?? this.leagueService.leagueSlug() ?? '',
    };
  }

  toggleNav(): void {
    this.navOpen.update((open) => !open);
  }

  closeNav(): void {
    this.navOpen.set(false);
  }
}
