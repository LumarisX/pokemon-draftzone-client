import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { DiffComponent } from '@pdz/shared/data/diff/diff.component';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import {
  CrowdMark,
  narrowWindow,
  ribbonSlots,
  roundName,
  stageRoundCount,
  trailSlots,
} from '../standings.model';

@Component({
  selector: 'pdz-team-standings',
  imports: [
    DiffComponent,
    GradeComponent,
    HelpComponent,
    IconComponent,
    RecordComponent,
    RouterLink,
    TeamComponent,
    TeamLogoComponent,
    TooltipDirective,
  ],
  templateUrl: './team-standings.component.html',
  styleUrl: './team-standings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamStandingsComponent {
  readonly standingData = input.required<League.TeamStandingsTable>();
  readonly label = input('Team standings');
  readonly rounds = input<readonly { name: string }[]>([]);
  readonly latestRound = input(-1);
  readonly cuts = input<readonly League.StandingsCut[]>([]);
  readonly ownTeamId = input<string | null>(null);
  readonly tournamentBase = input<string[] | null>(null);
  readonly crowd = input<ReadonlyMap<string, CrowdMark> | null>(null);

  protected readonly showDraws = computed(() =>
    this.standingData().teams.some((team) => (team.draws ?? 0) > 0),
  );

  protected readonly showPoints = computed(
    () =>
      this.showDraws() || (this.standingData().rules?.points.loss ?? 0) > 0,
  );

  protected readonly roundCount = computed(() => stageRoundCount(this.standingData()));

  protected readonly roundHeads = computed(() => {
    const count = this.roundCount();
    const { start, end } = narrowWindow(count, this.latestRound());
    return Array.from({ length: count }, (_, index) => ({
      number: index + 1,
      name: roundName(this.rounds(), index),
      narrow: index >= start && index <= end,
      latest: index === this.latestRound(),
    }));
  });

  protected readonly showCrowd = computed(() => {
    const crowd = this.crowd();
    return (
      !!crowd?.size &&
      this.standingData().teams.some((team) => crowd.has(team.id))
    );
  });

  protected readonly crowdHelp = computed(() => {
    const crowd = this.crowd();
    const preseason = !!crowd && [...crowd.values()].some((m) => m.preseason);
    return preseason
      ? 'Power Rankings grade from before the first result.'
      : 'Grade from Power Rankings so far.';
  });

  protected readonly narrowTail = computed(() => 1 + (this.showPoints() ? 1 : 0));

  protected readonly tail = computed(
    () => this.narrowTail() + 2 + (this.showCrowd() ? 1 : 0),
  );

  protected readonly rows = computed(() => {
    const base = this.tournamentBase();
    const own = this.ownTeamId();
    const crowd = this.crowd();
    const cuts = new Map(this.cuts().map((cut) => [cut.after, cut.label]));
    const teams = this.standingData().teams;
    return teams.map((team, index) => {
      return {
        team,
        rank: index + 1,
        you: !!own && team.id === own,
        logo: getTeamLogoSrc(team.logo),
        link: base && team.teamSlug ? [...base, 'teams', team.teamSlug] : null,
        move: team.direction ?? 0,
        slots: ribbonSlots(
          trailSlots(
            team.results.slice(0, this.roundCount()),
            this.rounds().slice(0, this.roundCount()),
            this.latestRound(),
          ),
        ),
        crowd: crowd?.get(team.id) ?? null,
        cut: index < teams.length - 1 ? (cuts.get(index + 1) ?? null) : null,
      };
    });
  });

  protected matchupLink(slug: string | null): string[] | null {
    const base = this.tournamentBase();
    return base && slug ? [...base, 'matchups', slug] : null;
  }

  protected moveSize(move: number): number {
    return Math.abs(move);
  }

  protected moveLabel(move: number): string {
    return move > 0 ? `Up ${move} since last round` : `Down ${-move} since last round`;
  }

  protected crowdLabel(mark: CrowdMark): string {
    return mark.rank ? `Power Rankings: ${mark.rank} of ${mark.of}` : '';
  }
}
