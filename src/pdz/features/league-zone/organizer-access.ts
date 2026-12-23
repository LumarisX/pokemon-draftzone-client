import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap } from 'rxjs';
import { LeagueManageService } from './league-manage/league-manage.service';
import { injectLeagueSignedIn } from './league-viewer';
import { LeagueZoneService } from './league-zone.service';

export function injectIsOrganizer(): Signal<boolean> {
  const manage = inject(LeagueManageService);
  const league = inject(LeagueZoneService);

  return toSignal(
    injectLeagueSignedIn().pipe(
      switchMap((signedIn) => {
        const leagueSlug = league.leagueSlug();
        const tournamentSlug = league.tournamentSlug();
        if (!signedIn || !leagueSlug || !tournamentSlug) return of(false);
        return manage.canManage(leagueSlug, tournamentSlug).pipe(
          map((roles) => roles.includes('organizer')),
          catchError(() => of(false)),
        );
      }),
    ),
    { initialValue: false },
  );
}
