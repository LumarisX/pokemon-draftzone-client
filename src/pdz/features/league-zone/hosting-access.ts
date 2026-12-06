import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '@pdz/core/services/auth0.service';
import { catchError, map, of, switchMap } from 'rxjs';
import { LeagueZoneService } from './league-zone.service';

export function injectCanCreateLeague(): Signal<boolean> {
  const auth = inject(AuthService);
  const league = inject(LeagueZoneService);

  return toSignal(
    auth.isAuthenticated$.pipe(
      switchMap((signedIn) =>
        signedIn
          ? league.getLeagueCapabilities().pipe(
              map((capabilities) => capabilities.canCreateLeague),
              catchError(() => of(false)),
            )
          : of(false),
      ),
    ),
    { initialValue: false },
  );
}
