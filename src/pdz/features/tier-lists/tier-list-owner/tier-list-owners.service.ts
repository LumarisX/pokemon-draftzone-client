import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';

export type OwnerLeague = { name: string; leagueSlug: string; logo?: string };

export const PERSONAL_OWNER: string = '~you';

export function leagueOf(owner: string): string | undefined {
  return owner === PERSONAL_OWNER ? undefined : owner;
}

@Injectable({ providedIn: 'root' })
export class TierListOwnersService {
  private readonly leagueZone = inject(LeagueZoneService);

  leagues(): Observable<OwnerLeague[]> {
    return this.leagueZone.getOwnedLeagues().pipe(
      map((owned) =>
        owned.leagues
          .filter((league) => !!league.role)
          .map(({ name, leagueSlug, logo }) => ({ name, leagueSlug, logo })),
      ),
      catchError(() => of([])),
    );
  }
}
