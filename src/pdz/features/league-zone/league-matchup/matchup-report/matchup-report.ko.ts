import { MatchKo } from '@pdz/features/drafts/matchup-overview/matchup.model';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { KoGraphRosters } from '@pdz/shared/widgets/ko-score/ko-graph.component';
import {
  KO_SIDES,
  KoGraph,
  KoKills,
  KoSheets,
  KoSide,
  keepSheet,
  koGraphFromStatuses,
  koIdOf,
  koIsPlaying,
  koKey,
  koKills,
  koState,
  koStatus,
  koSurvivors,
  kosFromKoGraph,
  orderedSheet,
  setKoState,
} from '@pdz/shared/widgets/ko-score/ko-graph.model';
import { KoRecapGame } from '@pdz/shared/widgets/ko-score/ko-recap.component';
import {
  KoForfeit,
  KoMatchState,
  classicKillsFor,
  koGamePlayed,
  koMatchState,
  koSeries,
  scoreWinner,
  storedOverride,
} from '@pdz/shared/widgets/ko-score/ko-match';
import { ResultView } from '@pdz/shared/widgets/ko-score/result-override.component';
import { scoreEntryOrder, toReplayLink } from '@pdz/shared/widgets/score-entry/score-entry.model';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  MatchupDetail,
  MatchupGame,
  MatchupKo,
  MatchupReportPayload,
  MatchupSideKey,
} from '../league-matchup.model';

export type KoSideMap = {
  league: Record<KoSide, MatchupSideKey>;
  ko: Record<MatchupSideKey, KoSide>;
};

const NO_KILLS: KoKills = { direct: 0, indirect: 0, teammate: 0 };

export function koSideMap(viewer: MatchupSideKey | null): KoSideMap {
  const [first, second] = scoreEntryOrder(viewer);
  return {
    league: { side1: first, side2: second },
    ko: { [first]: 'side1', [second]: 'side2' } as Record<MatchupSideKey, KoSide>,
  };
}

function teamOf(matchup: MatchupDetail, side: MatchupSideKey) {
  return side === 'side1' ? matchup.team1 : matchup.team2;
}

function gameTeam(game: MatchupGame, side: MatchupSideKey) {
  return side === 'side1' ? game.team1 : game.team2;
}

export function koRosters(
  matchup: MatchupDetail,
  sides: KoSideMap,
): KoGraphRosters {
  const roster = (side: KoSide) =>
    teamOf(matchup, sides.league[side]).draft.map((pokemon) => ({
      id: pokemon.id,
      name: getNameByPid(pokemon.id),
    }));
  return { side1: roster('side1'), side2: roster('side2') };
}

export function koSideNames(
  matchup: MatchupDetail,
  sides: KoSideMap,
): Record<KoSide, string> {
  return {
    side1: teamOf(matchup, sides.league.side1).name,
    side2: teamOf(matchup, sides.league.side2).name,
  };
}

function toMatchKos(kos: readonly MatchupKo[], sides: KoSideMap): MatchKo[] {
  const ref = (value: MatchupKo['victim']) => ({
    team: sides.ko[value.team] === 'side1' ? ('a' as const) : ('b' as const),
    pokemon: value.pokemon,
  });
  return kos.map((ko) => ({
    victim: ref(ko.victim),
    ...(ko.attacker ? { attacker: ref(ko.attacker) } : {}),
    indirect: ko.indirect,
    ...(ko.note ? { note: ko.note } : {}),
  }));
}

function fromMatchKos(kos: readonly MatchKo[], sides: KoSideMap): MatchupKo[] {
  const ref = (value: MatchKo['victim']) => ({
    team: sides.league[value.team === 'a' ? 'side1' : 'side2'],
    pokemon: value.pokemon,
  });
  return kos.map((ko) => ({
    victim: ref(ko.victim),
    ...(ko.attacker ? { attacker: ref(ko.attacker) } : {}),
    indirect: ko.indirect,
    ...(ko.note ? { note: ko.note } : {}),
  }));
}

function classicKills(
  game: MatchupGame,
  sides: KoSideMap,
): Record<string, KoKills> | null {
  if (game.kos) return null;
  const kills: Record<string, KoKills> = {};
  let any = false;
  for (const side of KO_SIDES) {
    for (const [id, stats] of Object.entries(
      gameTeam(game, sides.league[side]).team,
    )) {
      const entry = {
        direct: stats.kills?.direct ?? 0,
        indirect: stats.kills?.indirect ?? 0,
        teammate: stats.kills?.teammate ?? 0,
      };
      if (entry.direct || entry.indirect || entry.teammate) any = true;
      kills[koKey(side, id)] = entry;
    }
  }
  return any ? kills : null;
}

function gameGraph(game: MatchupGame, sides: KoSideMap): KoGraph {
  return koGraphFromStatuses(
    KO_SIDES.flatMap((side) =>
      Object.entries(gameTeam(game, sides.league[side]).team).map(
        ([id, stats]) => ({ key: koKey(side, id), status: stats.status }),
      ),
    ),
    toMatchKos(game.kos ?? [], sides),
  );
}

export function koRecapGame(game: MatchupGame, sides: KoSideMap): KoRecapGame {
  const classic = classicKills(game, sides);
  const kills = classic
    ? Object.fromEntries(
        Object.entries(classic).map(([key, { direct, indirect }]) => [
          key,
          direct + indirect,
        ]),
      )
    : null;
  const stored = gameGraph(game, sides);
  const scorers = [
    ...stored.edges.map((edge) => edge.from),
    ...Object.keys(kills ?? {}).filter((key) => kills?.[key]),
  ];
  const graph = scorers
    .filter((key) => !koIsPlaying(koState(stored, key)))
    .reduce((next, key) => setKoState(next, key, 'played'), stored);
  const roster = (side: KoSide) =>
    Object.keys(gameTeam(game, sides.league[side]).team).map((id) => ({
      id,
      name: getNameByPid(id),
    }));
  return {
    rosters: { side1: roster('side1'), side2: roster('side2') },
    graph,
    kills,
  };
}

function storedForfeit(matchup: MatchupDetail, sides: KoSideMap): KoForfeit {
  const report = matchup.report;
  const loser = (winner: MatchupSideKey) =>
    sides.ko[winner === 'side1' ? 'side2' : 'side1'];
  if (report) {
    if (!report.forfeit) return null;
    if (report.winner === 'side1' || report.winner === 'side2')
      return loser(report.winner);
    return 'both';
  }
  if (!matchup.forfeit) return null;
  if (matchup.winner === 'side1ffw' || matchup.winner === 'side1')
    return loser('side1');
  if (matchup.winner === 'side2ffw' || matchup.winner === 'side2')
    return loser('side2');
  return 'both';
}

function storedMatchResult(
  matchup: MatchupDetail,
  sides: KoSideMap,
): ResultView {
  const score = matchup.report?.score ?? matchup.score;
  const winner = matchup.report ? matchup.report.winner : matchup.winner;
  const league = winner === 'side1' || winner === 'side2' ? winner : null;
  return {
    score: {
      side1: sides.league.side1 === 'side1' ? score.team1 : score.team2,
      side2: sides.league.side2 === 'side1' ? score.team1 : score.team2,
    },
    winner: league ? sides.ko[league] : null,
  };
}

export type KoReportSeed = {
  state: KoMatchState;
  pastes: Record<KoSide, string>;
  notes: string;
};

export function koReportSeed(
  matchup: MatchupDetail,
  sides: KoSideMap,
): KoReportSeed {
  const report = matchup.report;
  const games = report?.matches.length ? report.matches : matchup.matches;

  const rosterKeys = (side: KoSide) =>
    teamOf(matchup, sides.league[side]).draft.map((pokemon) =>
      koKey(side, pokemon.id),
    );
  const sheet = (side: KoSide) =>
    orderedSheet(
      rosterKeys(side),
      games.flatMap((game) =>
        Object.keys(gameTeam(game, sides.league[side]).team).map((id) =>
          koKey(side, id),
        ),
      ),
    );
  const sheets: KoSheets = { side1: sheet('side1'), side2: sheet('side2') };

  const graphs: KoGraph[] = games.map((game) =>
    keepSheet(gameGraph(game, sides), sheets),
  );

  const base = koMatchState(sheets, graphs);
  const forfeit = storedForfeit(matchup, sides);
  const state: KoMatchState = games.length
    ? {
        ...base,
        links: games.map((game) => game.link ?? ''),
        gameOverrides: games.map((game, index) => {
          const auto = {
            side1: koSurvivors(graphs[index], sheets.side1),
            side2: koSurvivors(graphs[index], sheets.side2),
          };
          const stored = {
            side1: gameTeam(game, sides.league.side1).score,
            side2: gameTeam(game, sides.league.side2).score,
          };
          const winner = KO_SIDES.find(
            (side) => gameTeam(game, sides.league[side]).winner,
          );
          return storedOverride(
            { score: auto, winner: scoreWinner(auto) },
            { score: stored, winner: winner ?? null },
          );
        }),
        classicKills: games.map((game) => classicKills(game, sides)),
        forfeit,
      }
    : { ...base, forfeit };

  if (games.length > 1 && !forfeit) {
    state.matchOverride = storedOverride(
      koSeries(state, null).auto,
      storedMatchResult(matchup, sides),
    );
  }

  const paste = (side: KoSide) => {
    const league = sides.league[side];
    const fromReport =
      league === 'side1' ? report?.side1Paste : report?.side2Paste;
    return fromReport ?? teamOf(matchup, league).paste ?? '';
  };

  return {
    state,
    pastes: { side1: paste('side1'), side2: paste('side2') },
    notes: report ? (report.notes ?? '') : (matchup.forfeitReason ?? ''),
  };
}

export function koReportPayload(
  state: KoMatchState,
  sides: KoSideMap,
  extras: { pastes: Record<KoSide, string>; notes?: string },
): MatchupReportPayload {
  const series = koSeries(state, null);
  const toLeague = (side: KoSide | null) =>
    side ? sides.league[side] : ('draw' as const);

  const matches = state.forfeit
    ? []
    : state.games.flatMap((graph, index) => {
        if (!koGamePlayed(state, index)) return [];
        const view = series.games[index];
        const classic = classicKillsFor(state, index);
        const pokemon = (side: KoSide) =>
          Object.fromEntries(
            state.sheets[side].map((key): [string, League.MatchPokemonStats] => [
              koIdOf(key),
              {
                status: koStatus(graph, key),
                kills: classic ? (classic[key] ?? NO_KILLS) : koKills(graph, key),
              },
            ]),
          );
        const team = (league: MatchupSideKey) => {
          const side = sides.ko[league];
          return { score: view.score[side], pokemon: pokemon(side) };
        };
        return [
          {
            link: toReplayLink(state.links[index] ?? ''),
            winner: toLeague(view.winner),
            team1: team('side1'),
            team2: team('side2'),
            ...(classic
              ? {}
              : { kos: fromMatchKos(kosFromKoGraph(graph), sides) }),
          },
        ];
      });

  const score = series.match.score;
  const side = (league: MatchupSideKey) => score[sides.ko[league]];
  const pastes = extras.pastes;

  return {
    score: { team1: side('side1'), team2: side('side2') },
    winner: toLeague(series.match.winner),
    ...(state.forfeit ? { forfeit: true } : {}),
    matches,
    notes: extras.notes?.trim() || undefined,
    side1Paste: pastes[sides.ko.side1].trim() || undefined,
    side2Paste: pastes[sides.ko.side2].trim() || undefined,
  };
}
