import { inject, Injectable } from '@angular/core';
import type {
  LearnsetMove,
  SpeciesBuildData,
} from '@pdz/features/teambuilder/data/teambuilder.models';
import { TeambuilderService } from '@pdz/features/teambuilder/data/teambuilder.service';
import {
  catchError,
  map,
  Observable,
  shareReplay,
  switchMap,
  throwError,
} from 'rxjs';

export interface SetChoices {
  readonly species: SpeciesBuildData;
  readonly moves: readonly LearnsetMove[];
}

@Injectable({ providedIn: 'root' })
export class SetBuilderData {
  private readonly service = inject(TeambuilderService);
  private readonly known = new Map<string, Observable<SetChoices>>();

  choicesFor(id: string, ruleset: string): Observable<SetChoices> {
    const key = `${ruleset}/${id}`;
    const known = this.known.get(key);
    if (known) return known;
    const request = this.service.getSpecies(id, ruleset).pipe(
      switchMap((species) =>
        this.service
          .getLearnset({ id, ruleset, types: species.types })
          .pipe(map((moves) => ({ species, moves }))),
      ),
      catchError((error: unknown) => {
        this.known.delete(key);
        return throwError(() => error);
      }),
      shareReplay(1),
    );
    this.known.set(key, request);
    return request;
  }
}
