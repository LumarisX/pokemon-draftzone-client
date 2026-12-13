import { ScoreEntryWarningGroup } from '@pdz/shared/widgets/score-entry/score-entry.model';
import {
  KO_SIDES,
  KoGraph,
  KoKills,
  KoSheets,
  KoSide,
  emptyKoGraph,
  incomingKo,
  koGraphWinner,
  koIsPlaying,
  koState,
  koSurvivors,
} from './ko-graph.model';
import {
  ResultOverride,
  ResultView,
  resolveResult,
} from './result-override.component';

export type BestOf = 1 | 3 | 5 | null;

export type KoMatchState = {
  sheets: KoSheets;
  games: KoGraph[];
  links: string[];
  gameOverrides: (ResultOverride | null)[];
  classicKills: (Record<string, KoKills> | null)[];
  matchOverride: ResultOverride | null;
  forfeit: KoForfeit;
};

export type KoForfeit = KoSide | 'both' | null;

export type KoGameView = ResultView & {
  index: number;
  auto: ResultView;
  overridden: boolean;
  kos: number;
};

export type KoSeries = {
  games: KoGameView[];
  auto: ResultView;
  match: ResultView & { overridden: boolean };
};

export function koForfeited(forfeit: KoForfeit, side: KoSide): boolean {
  return forfeit === side || forfeit === 'both';
}

export function toggleKoForfeit(forfeit: KoForfeit, side: KoSide): KoForfeit {
  const other: KoSide = side === 'side1' ? 'side2' : 'side1';
  const sides = {
    [side]: !koForfeited(forfeit, side),
    [other]: koForfeited(forfeit, other),
  } as Record<KoSide, boolean>;
  if (sides.side1 && sides.side2) return 'both';
  if (sides.side1) return 'side1';
  if (sides.side2) return 'side2';
  return null;
}

export function koForfeitWinner(forfeit: KoForfeit): KoSide | null {
  if (forfeit === 'side1') return 'side2';
  if (forfeit === 'side2') return 'side1';
  return null;
}

export function koMatchState(sheets: KoSheets, games: KoGraph[]): KoMatchState {
  const list = games.length ? games : [emptyKoGraph()];
  return {
    sheets,
    games: list,
    links: list.map(() => ''),
    gameOverrides: list.map(() => null),
    classicKills: list.map(() => null),
    matchOverride: null,
    forfeit: null,
  };
}

export function addKoGame(state: KoMatchState): KoMatchState {
  return {
    ...state,
    games: [...state.games, emptyKoGraph()],
    links: [...state.links, ''],
    gameOverrides: [...state.gameOverrides, null],
    classicKills: [...state.classicKills, null],
  };
}

export function removeKoGame(state: KoMatchState, index: number): KoMatchState {
  if (state.games.length <= 1) return state;
  const drop = <T>(list: T[]) => list.filter((_, i) => i !== index);
  return {
    ...state,
    games: drop(state.games),
    links: drop(state.links),
    gameOverrides: drop(state.gameOverrides),
    classicKills: drop(state.classicKills),
  };
}

export function classicKillsFor(
  state: KoMatchState,
  index: number,
): Record<string, KoKills> | null {
  const kills = state.classicKills[index] ?? null;
  return kills && !state.games[index]?.edges.length ? kills : null;
}

export function ensureKoGames(state: KoMatchState, count: number): KoMatchState {
  let next = state;
  while (next.games.length < count) next = addKoGame(next);
  return next;
}

function gameView(
  state: KoMatchState,
  index: number,
): KoGameView {
  const graph = state.games[index];
  const auto: ResultView = {
    score: {
      side1: koSurvivors(graph, state.sheets.side1),
      side2: koSurvivors(graph, state.sheets.side2),
    },
    winner: koGraphWinner(graph, state.sheets),
  };
  return {
    index,
    auto,
    ...resolveResult(auto, state.gameOverrides[index] ?? null),
    kos: graph.edges.length,
  };
}

function leader(score: Record<KoSide, number>): KoSide | null {
  if (score.side1 === score.side2) return null;
  return score.side1 > score.side2 ? 'side1' : 'side2';
}

export const scoreWinner = leader;

export function storedOverride(
  auto: ResultView,
  stored: ResultView,
): ResultOverride | null {
  const sameScore =
    stored.score.side1 === auto.score.side1 &&
    stored.score.side2 === auto.score.side2;
  const score = sameScore ? null : stored.score;
  const derived = score ? leader(score) : auto.winner;
  const winner = stored.winner === derived ? null : stored.winner;
  return score || winner ? { score, winner } : null;
}

export function koGamePlayed(state: KoMatchState, index: number): boolean {
  const graph = state.games[index];
  if (!graph) return false;
  if (state.gameOverrides[index] || classicKillsFor(state, index)) return true;
  return [...state.sheets.side1, ...state.sheets.side2].some((key) =>
    koIsPlaying(koState(graph, key)),
  );
}

export function koMatchWarnings(
  state: KoMatchState,
  sideNames: Record<KoSide, string>,
  options: { expectedSheet?: number } = {},
): ScoreEntryWarningGroup[] {
  if (state.forfeit) return [];
  const groups: ScoreEntryWarningGroup[] = [];
  const expected = options.expectedSheet;

  if (expected) {
    const messages = KO_SIDES.filter(
      (side) =>
        state.sheets[side].length && state.sheets[side].length !== expected,
    ).map(
      (side) =>
        `${sideNames[side]} has ${state.sheets[side].length} Pokémon selected, not ${expected}.`,
    );
    if (messages.length) groups.push({ where: 'Teams', messages });
  }

  state.games.forEach((graph, index) => {
    if (!koGamePlayed(state, index)) return;
    const messages: string[] = [];
    const playing = (side: KoSide) =>
      state.sheets[side].filter((key) => koIsPlaying(koState(graph, key)))
        .length;
    const [side1, side2] = [playing('side1'), playing('side2')];
    if (side1 && side2 && side1 !== side2) {
      messages.push(
        `${sideNames.side1} played ${side1} Pokémon, ${sideNames.side2} played ${side2}.`,
      );
    }
    if (!classicKillsFor(state, index)) {
      const unclaimed = [...state.sheets.side1, ...state.sheets.side2].filter(
        (key) =>
          koState(graph, key) === 'fainted' && !incomingKo(graph, key),
      ).length;
      if (unclaimed) {
        messages.push(
          unclaimed === 1
            ? '1 fainted Pokémon has no KO arrow.'
            : `${unclaimed} fainted Pokémon have no KO arrow.`,
        );
      }
    }
    if (messages.length) groups.push({ where: `Game ${index + 1}`, messages });
  });

  const series = koSeries(state, null);
  const winner = series.match.winner;
  if (winner) {
    const other: KoSide = winner === 'side1' ? 'side2' : 'side1';
    if (series.match.score[winner] < series.match.score[other]) {
      groups.push({
        where: 'Match result',
        messages: [
          `${sideNames[winner]} is set as the winner but has the lower score.`,
        ],
      });
    }
  }

  return groups;
}

export function koSeries(state: KoMatchState, bestOf: BestOf): KoSeries {
  const wins: Record<KoSide, number> = { side1: 0, side2: 0 };
  const games: KoGameView[] = [];

  if (bestOf === null) {
    state.games.forEach((_, index) => {
      const view = gameView(state, index);
      games.push(view);
      if (view.winner) wins[view.winner] += 1;
    });
  } else {
    const needed = Math.ceil(bestOf / 2);
    for (let index = 0; index < bestOf; index++) {
      const view = gameView(state, index);
      games.push(view);
      if (!view.winner) break;
      wins[view.winner] += 1;
      if (wins[view.winner] === needed) break;
    }
  }

  const auto: ResultView =
    games.length === 1
      ? { score: games[0].score, winner: games[0].winner }
      : {
          score: wins,
          winner:
            bestOf === null
              ? leader(wins)
              : wins.side1 === Math.ceil(bestOf / 2)
                ? 'side1'
                : wins.side2 === Math.ceil(bestOf / 2)
                  ? 'side2'
                  : null,
        };
  const match = resolveResult(auto, state.matchOverride);
  if (state.forfeit) {
    return {
      games,
      auto,
      match: { ...match, winner: koForfeitWinner(state.forfeit) },
    };
  }
  return { games, auto, match };
}
