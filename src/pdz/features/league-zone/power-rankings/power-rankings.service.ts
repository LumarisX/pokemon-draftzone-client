import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '../league-zone.service';
import {
  BallotGrade,
  PowerRankings,
  SharedBallot,
  TeamAnalysis,
} from './power-rankings.model';

@Injectable({ providedIn: 'root' })
export class PowerRankingsService {
  private readonly api = inject(ApiService);
  private readonly leagueZone = inject(LeagueZoneService);

  private base(): string {
    return `leagues/${this.leagueZone.leagueSlug()}/tournaments/${this.leagueZone.tournamentSlug()}/power-rankings`;
  }

  load() {
    return this.api.get<PowerRankings>(this.base());
  }

  ballot(profileId: string) {
    return this.api.get<SharedBallot>(`${this.base()}/ballots/${profileId}`);
  }

  analysis(teamId: string) {
    return this.api.get<TeamAnalysis>(`${this.base()}/teams/${teamId}/analysis`);
  }

  saveBallot(grades: readonly BallotGrade[]) {
    return this.api.put<PowerRankings>(`${this.base()}/ballot`, {
      grades: grades.flatMap((grade) => {
        const factors =
          grade.factors && Object.keys(grade.factors).length
            ? grade.factors
            : null;
        const note = grade.note?.trim() || null;
        if (grade.grade === null && !factors && !note) return [];
        return [
          {
            team: grade.team,
            grade: grade.grade,
            order: grade.order,
            ...(factors ? { factors } : {}),
            ...(note ? { note } : {}),
          },
        ];
      }),
    });
  }
}
