import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  signal,
} from '@angular/core';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { TeamStandingsComponent } from '@pdz/features/league-zone/league-standings/team-standings/team-standings.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import {
  MatchupComponent,
  MatchupTeam,
} from '@pdz/shared/data/matchup/matchup.component';
import { teamLogo } from './about.fixtures';
import {
  REPORTS,
  SAMPLE_CUTS,
  SAMPLE_ROUNDS,
  sampleStandings,
} from './about-standings.fixtures';

@Component({
  selector: 'pdz-about-organizer',
  imports: [
    ButtonComponent,
    CardComponent,
    MatchupComponent,
    TeamStandingsComponent,
  ],
  templateUrl: './about-organizer.component.html',
  styleUrl: './about-organizer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutOrganizerComponent {
  private readonly approved = signal<ReadonlySet<number>>(new Set());

  readonly compact = input(false, { transform: booleanAttribute });

  protected readonly rounds = computed(() =>
    this.compact() ? [] : SAMPLE_ROUNDS,
  );
  protected readonly cuts = SAMPLE_CUTS;
  protected readonly latestRound = computed(() =>
    this.approved().size ? SAMPLE_ROUNDS.length - 1 : SAMPLE_ROUNDS.length - 2,
  );
  protected readonly table = computed(() => {
    const table = sampleStandings(this.approved());
    if (!this.compact()) return table;
    return {
      ...table,
      teams: table.teams.map((team) => ({ ...team, results: [] })),
    };
  });

  protected readonly reports = computed(() =>
    REPORTS.map((report, index) => ({
      index,
      approved: this.approved().has(index),
      winner: {
        name: report.winner,
        logo: getTeamLogoSrc(teamLogo(report.winner)),
        score: report.margin,
        result: 'win',
      } satisfies MatchupTeam,
      loser: {
        name: report.loser,
        logo: getTeamLogoSrc(teamLogo(report.loser)),
        score: 0,
        result: 'loss',
      } satisfies MatchupTeam,
    })),
  );

  protected readonly anyApproved = computed(() => this.approved().size > 0);

  protected approve(index: number): void {
    this.approved.update((approved) => new Set([...approved, index]));
  }

  protected reset(): void {
    this.approved.set(new Set());
  }
}
