import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BELOW_SMALL, injectMediaQuery } from '@pdz/core/utils/media-query';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import {
  ROSTERS,
  TEAM_NAMES,
  teamLogo,
} from '@pdz/features/pages/about/about.fixtures';
import {
  REPORTS,
  sampleStandings,
} from '@pdz/features/pages/about/about-standings.fixtures';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { ResultBoxComponent } from '@pdz/shared/data/result-box/result-box.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { HOME_SPEEDS, HOME_STARTS } from './home.data';

const BOARD_SIZE = 9;
const ROWS = 3;

const TAKEN: Record<number, string> = {
  1: TEAM_NAMES.team1,
  4: TEAM_NAMES.team2,
  6: TEAM_NAMES.team2,
};

const logo = (name: string) => getTeamLogoSrc(teamLogo(name));

@Component({
  selector: 'pdz-home-doors',
  imports: [
    IconComponent,
    PokemonComponent,
    RecordComponent,
    ResultBoxComponent,
    RouterLink,
    SpriteComponent,
    TeamLogoComponent,
  ],
  templateUrl: './home-doors.component.html',
  styleUrl: './home-doors.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeDoorsComponent {
  protected readonly phone = injectMediaQuery(BELOW_SMALL);
  protected readonly doors = HOME_STARTS;

  protected readonly board = ROSTERS.team1
    .flatMap((pokemon, index) => [ROSTERS.team2[index], pokemon])
    .slice(0, BOARD_SIZE)
    .map((pokemon, index) => ({
      pokemon,
      takenLogo: TAKEN[index] ? logo(TAKEN[index]) : null,
    }));

  protected readonly standings = sampleStandings(new Set())
    .teams.slice(0, ROWS)
    .map(({ name, wins, losses }) => ({
      name,
      wins,
      losses,
      logo: logo(name),
    }));

  protected readonly speeds = HOME_SPEEDS.slice(0, ROWS);

  protected readonly scores = REPORTS.map(({ winner, loser, margin }) => ({
    winner: { name: winner, logo: logo(winner) },
    loser: { name: loser, logo: logo(loser) },
    margin,
  }));
}
