import { inject } from '@angular/core';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { AuthService } from '@pdz/core/services/auth0.service';
import { Observable, of } from 'rxjs';
import { LeagueZoneService } from './league-zone.service';

export function injectLeagueSignedIn(): Observable<boolean> {
  return isDemoLeague(inject(LeagueZoneService).leagueSlug())
    ? of(true)
    : inject(AuthService).isAuthenticated$;
}
