import { Injectable, inject } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { LeaguesHome } from './leagues-home.model';

@Injectable({ providedIn: 'root' })
export class LeaguesHomeService {
  private readonly api = inject(ApiService);

  get() {
    return this.api.get<LeaguesHome>('leagues-home');
  }
}
