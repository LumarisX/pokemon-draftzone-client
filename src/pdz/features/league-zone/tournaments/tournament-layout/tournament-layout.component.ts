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

export interface PrivateTournament {
  tournamentName: string | undefined;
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
  readonly privateTournament = signal<PrivateTournament | null>(null);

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
            .getLeagueInfo({ suppressStatuses: [403] })
            .pipe(
              map(() => null),
              catchError((err) => of(this.privateFrom(err))),
            );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((hidden) => {
        this.privateTournament.set(hidden);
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
      if (this.privateTournament()) this.navContext.clear(drawer);
      else this.navContext.set(drawer);
    });
    inject(DestroyRef).onDestroy(() => this.navContext.clear(drawer));
  }

  private privateFrom(err: unknown): PrivateTournament | null {
    const error = toApiError(err);
    if (error?.code !== PRIVATE_TOURNAMENT_CODE) return null;
    const details = error.details ?? {};
    return {
      tournamentName: asText(details['tournamentName']),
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
