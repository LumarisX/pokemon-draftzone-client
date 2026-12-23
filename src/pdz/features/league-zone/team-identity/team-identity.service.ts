import { Injectable, inject } from '@angular/core';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { ApiService } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { Observable, of } from 'rxjs';
import { IdentityPack, SavedIdentity } from './team-identity.model';

@Injectable({ providedIn: 'root' })
export class TeamIdentityService {
  private readonly api = inject(ApiService);
  private readonly league = inject(LeagueZoneService);

  packs(): Observable<IdentityPack[]> {
    if (this.inDemo()) return of([]);
    return this.api.get<IdentityPack[]>('team-identities');
  }

  rename(id: string, name: string): Observable<SavedIdentity> {
    return this.api.patch<SavedIdentity>(['team-identities', 'mine', id], {
      name,
    });
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(['team-identities', 'mine', id]);
  }

  mine(): Observable<SavedIdentity[]> {
    if (this.inDemo()) return of([]);
    return this.api.get<SavedIdentity[]>(['team-identities', 'mine'], {
      errorHandlingOptions: { suppressStatuses: [401] },
    });
  }

  private inDemo(): boolean {
    return isDemoLeague(this.league.leagueSlug());
  }
}
