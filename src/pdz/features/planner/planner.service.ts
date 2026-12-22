import { Injectable, inject } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { Observable, map, of } from 'rxjs';
import {
  Summary,
  TypeChart,
  MoveChart,
  Coverage,
} from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { DraftPokemon } from '../drafts/draft.model';
import { Type } from '@pdz/shared/data';
import { PlannerTournament } from './planner-context';

export type PlannerSource = PlannerTournament | { tierList: string };

export type Planner = {
  summary: Summary;
  typechart: TypeChart;
  movechart: MoveChart;
  coverage: Coverage;
  recommended: {
    all: {
      pokemon: DraftPokemon[];
      types: Type[][];
    };
    unique: {
      pokemon: DraftPokemon[];
      types: Type[][];
    };
  };
};

@Injectable({
  providedIn: 'root',
})
export class PlannerService {
  private apiService = inject(ApiService);

  private cacheSize: number = 10;
  private cache: { key: string; data: Planner }[] = new Array(this.cacheSize);
  private currentIndex: number = 0;

  getPlannerDetails(
    team: string[],
    format: string,
    ruleset: string,
    source: PlannerSource | null,
  ): Observable<Planner> {
    const cacheKey = JSON.stringify([format, ruleset, source, team]);
    const cachedData = this.cache.find((item) => item && item.key === cacheKey);
    if (cachedData) {
      return of(cachedData.data);
    } else {
      return this.apiService
        .get<Planner>(`planner`, {
          params: {
            team: team.join(','),
            format: format,
            ruleset: ruleset,
            ...source,
          },
        })
        .pipe(
          map((data: Planner) => {
            this.cache[this.currentIndex] = { key: cacheKey, data: data };
            this.currentIndex = (this.currentIndex + 1) % this.cacheSize;
            return data;
          }),
        );
    }
  }
}
