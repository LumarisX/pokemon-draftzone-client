import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { DataService } from '@pdz/core/services/data.service';
import { catchError, map, Observable, of, tap } from 'rxjs';
import { CalcEngine, type CalculatorData } from '../calc/engine';

export type RulesetGroup = [string, { id: string; label: string }[]];

@Injectable({ providedIn: 'root' })
export class CalculatorService {
  private readonly api = inject(ApiService);
  private readonly data = inject(DataService);
  private readonly engines = new Map<string, CalcEngine>();

  getRulesets(): Observable<RulesetGroup[]> {
    return this.api.get<RulesetGroup[]>('data/calculator/rulesets');
  }

  getEngine(ruleset: string): Observable<CalcEngine> {
    const known = this.engines.get(ruleset);
    if (known) return of(known);
    return this.api
      .get<CalculatorData>('data/calculator', { params: { ruleset } })
      .pipe(
        map((data) => new CalcEngine(data)),
        tap((engine) => this.engines.set(ruleset, engine)),
      );
  }

  getLearnsets(
    ruleset: string,
  ): Observable<ReadonlyMap<string, ReadonlySet<string>>> {
    return this.data.getLearnsets(ruleset).pipe(
      map(
        ({ moves, learnsets }) =>
          new Map(
            Object.entries(learnsets).map(([id, learned]) => [
              id,
              new Set(learned.map((index) => moves[index].id)),
            ]),
          ),
      ),
      catchError(() => of(new Map<string, ReadonlySet<string>>())),
    );
  }
}
