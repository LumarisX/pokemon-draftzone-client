import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import {
  LEAGUE_ZONE_PATH,
  POOLS_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { AuthService } from '@pdz/core/services/auth0.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { catchError, map, of, switchMap, take } from 'rxjs';

export const tournamentDraftRedirect: CanActivateFn = (route) => {
  const router = inject(Router);
  const leagueService = inject(LeagueZoneService);
  const params = Object.assign(
    {},
    ...route.pathFromRoot.map((snapshot) => snapshot.params),
  );
  const leagueSlug: string = params['leagueSlug'];
  const tournamentSlug: string = params['tournamentSlug'];
  const pools = [
    '/',
    LEAGUE_ZONE_PATH,
    leagueSlug,
    TOURNAMENTS_PATH,
    tournamentSlug,
    POOLS_PATH,
  ];

  const signedIn$ = isDemoLeague(leagueSlug)
    ? of(true)
    : inject(AuthService).isAuthenticated$;
  return signedIn$.pipe(
    take(1),
    switchMap((isAuthenticated) =>
      isAuthenticated
        ? leagueService
            .getCoachData({
              suppressStatuses: [404],
              leagueSlug,
              tournamentSlug,
            })
            .pipe(catchError(() => of(null)))
        : of(null),
    ),
    map((coach) =>
      router.createUrlTree(
        coach?.pool ? [...pools, coach.pool.poolSlug, 'draft'] : pools,
      ),
    ),
  );
};
