import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { TeamSlot, orderForViewer } from '@pdz/core/utils/versus';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  ResultBoxComponent,
  ResultBoxResult,
} from '@pdz/shared/data/result-box/result-box.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import {
  KoRecapComponent,
  KoRecapGame,
} from '@pdz/shared/widgets/ko-score/ko-recap.component';
import { MatchupDetail, MatchupGame } from '../league-matchup.model';
import {
  koRecapGame,
  koSideMap,
  koSideNames,
} from '../matchup-report/matchup-report.ko';

type GameSide = {
  slot: TeamSlot;
  name: string;
  logo: string | undefined;
  score: number;
  result: ResultBoxResult;
};

type GameRow = {
  link: string | null;
  sides: GameSide[];
  recap: KoRecapGame | null;
};

export function hasKoNotes(games: readonly MatchupGame[]): boolean {
  return games.some((game) => game.kos?.some((ko) => ko.note));
}

@Component({
  selector: 'pdz-matchup-games',
  imports: [
    ButtonComponent,
    KoRecapComponent,
    ResultBoxComponent,
    TeamComponent,
  ],
  templateUrl: './matchup-games.component.html',
  styleUrl: './matchup-games.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchupGamesComponent {
  readonly matchup = input.required<MatchupDetail>();
  readonly games = input.required<readonly MatchupGame[]>();

  private readonly sideMap = computed(() =>
    koSideMap(this.matchup().viewer.side),
  );

  protected readonly sideNames = computed(() =>
    koSideNames(this.matchup(), this.sideMap()),
  );

  protected readonly rows = computed(() =>
    this.games().map((game) => this.toRow(game)),
  );

  private toRow(game: MatchupGame): GameRow {
    const m = this.matchup();
    const sides = orderForViewer(m.team1, m.team2, m.viewer.side);
    const recap = koRecapGame(game, this.sideMap());
    const decided = game.team1.winner || game.team2.winner;
    return {
      link: game.link?.trim() || null,
      sides: [sides.team1, sides.team2].map(({ slot, stored, value }) => {
        const played = stored === 'side1' ? game.team1 : game.team2;
        return {
          slot,
          name: value.name,
          logo: getTeamLogoSrc(value.logo),
          score: played.score,
          result: !decided ? 'draw' : played.winner ? 'win' : 'loss',
        };
      }),
      recap:
        recap.rosters.side1.length || recap.rosters.side2.length ? recap : null,
    };
  }
}
