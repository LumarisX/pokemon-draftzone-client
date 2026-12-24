import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DataService } from '@pdz/core/services/data.service';
import { catchError, map, of } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class RulesetLabels {
  private readonly labels = toSignal(
    inject(DataService)
      .getRulesets()
      .pipe(
        map(
          (groups) =>
            new Map(
              groups.flatMap(([, rulesets]) =>
                rulesets.map(({ id, label }) => [id, label] as const),
              ),
            ),
        ),
        catchError(() => of(new Map<string, string>())),
      ),
  );

  label(id: string | null | undefined): string {
    if (!id) return '';
    const labels = this.labels();
    return labels ? (labels.get(id) ?? id) : '';
  }
}
