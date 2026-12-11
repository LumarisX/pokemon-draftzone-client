import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';

type TeamRow = {
  team: League.LeagueTeam;
  link: string[];
  logo: string | undefined;
  cost: number;
  hidden: string | null;
};

@Component({
  selector: 'pdz-league-teams-table',
  imports: [IconComponent, RecordComponent, SpriteComponent, TeamComponent],
  templateUrl: './teams-table.component.html',
  styleUrl: './teams-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueTeamsTableComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly teams = input.required<League.LeagueTeam[]>();
  readonly label = input.required<string>();
  readonly slots = input<number>(6);

  readonly placeholders = computed(() =>
    Array.from({ length: Math.max(this.slots(), 1) }),
  );

  readonly hasRecords = computed(() =>
    this.teams().some((team) => !!team.record),
  );

  readonly showDraws = computed(() =>
    this.teams().some((team) => (team.record?.draws ?? 0) > 0),
  );

  readonly rows = computed<TeamRow[]>(() =>
    this.teams().map((team) => ({
      team,
      link: ['..', 'teams', team.slug],
      logo: getTeamLogoSrc(team.logo),
      cost: team.draft.reduce((total, pokemon) => total + pokemon.cost, 0),
      hidden: team.picksHidden ? this.hiddenLabel(team.pickCount ?? 0) : null,
    })),
  );

  open(row: TeamRow, event: MouseEvent): void {
    if ((event.target as Element).closest('a, button')) return;
    this.router.navigate(row.link, { relativeTo: this.route });
  }

  private hiddenLabel(count: number): string {
    return `${count} ${count === 1 ? 'pick' : 'picks'}, hidden until the draft ends`;
  }
}
