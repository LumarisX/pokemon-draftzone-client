import { koKey, linkKo, setKoState } from '@pdz/shared/widgets/ko-score/ko-graph.model';
import { KoMatchState } from '@pdz/shared/widgets/ko-score/ko-match';
import { MatchupDetail, MatchupGame } from '../league-matchup.model';
import {
  koRecapGame,
  koReportPayload,
  koReportSeed,
  koSideMap,
  koSideNames,
} from './matchup-report.ko';

function side(name: string, ids: string[]) {
  return {
    id: name,
    slug: name.toLowerCase(),
    name,
    coach: 'Coach',
    score: 0,
    draft: ids.map((id) => ({ id })),
    coachId: name,
  };
}

function matchup(
  matches: MatchupGame[] = [],
  extra: Partial<MatchupDetail> = {},
  viewerSide: 'side1' | 'side2' | null = null,
): MatchupDetail {
  return {
    id: 'm',
    slug: 'm',
    team1: side('Home', ['pikachu', 'garchomp', 'toxapex']),
    team2: side('Away', ['gengar', 'snorlax']),
    matches,
    score: { team1: 0, team2: 0 },
    forfeit: false,
    stage: { id: 's', slug: 's', name: 'Stage' },
    round: null,
    viewer: {
      side: viewerSide,
      isOrganizer: false,
      chatEnabled: true,
      coachReportingEnabled: true,
      canChat: true,
      canReport: true,
      canReview: false,
      canSchedule: true,
    },
    ...extra,
  };
}

const playedGame: MatchupGame = {
  link: 'https://replay.pokemonshowdown.com/gen9-1',
  team1: {
    team: {
      pikachu: { status: 'survived', kills: { direct: 1 } },
      garchomp: { status: 'brought' },
    },
    score: 1,
    winner: true,
  },
  team2: {
    team: { gengar: { status: 'fainted' } },
    score: 0,
    winner: false,
  },
  kos: [
    {
      victim: { team: 'side2', pokemon: 'gengar' },
      attacker: { team: 'side1', pokemon: 'pikachu' },
      indirect: false,
    },
  ],
};

describe('matchup report KO mapping', () => {
  it('puts the viewer first', () => {
    const detail = matchup([], {}, 'side2');
    const sides = koSideMap('side2');

    expect(sides.league).toEqual({ side1: 'side2', side2: 'side1' });
    expect(koSideNames(detail, sides)).toEqual({ side1: 'Away', side2: 'Home' });
  });

  it('round-trips a saved game, benched Pokémon and KO list included', () => {
    const detail = matchup([playedGame]);
    const sides = koSideMap(null);
    const seed = koReportSeed(detail, sides);

    expect(seed.state.sheets).toEqual({
      side1: [koKey('side1', 'pikachu'), koKey('side1', 'garchomp')],
      side2: [koKey('side2', 'gengar')],
    });
    expect(seed.state.gameOverrides).toEqual([null]);

    const payload = koReportPayload(seed.state, sides, { pastes: seed.pastes });
    expect(payload.matches).toEqual([
      {
        link: playedGame.link,
        winner: 'side1',
        team1: {
          score: 1,
          pokemon: {
            pikachu: {
              status: 'survived',
              kills: { direct: 1, indirect: 0, teammate: 0 },
            },
            garchomp: {
              status: 'brought',
              kills: { direct: 0, indirect: 0, teammate: 0 },
            },
          },
        },
        team2: {
          score: 0,
          pokemon: {
            gengar: {
              status: 'fainted',
              kills: { direct: 0, indirect: 0, teammate: 0 },
            },
          },
        },
        kos: playedGame.kos,
      },
    ]);
    expect(payload).toMatchObject({
      score: { team1: 1, team2: 0 },
      winner: 'side1',
    });
  });

  it('maps sides back to the league when the viewer is team 2', () => {
    const sides = koSideMap('side2');
    const seed = koReportSeed(matchup([playedGame], {}, 'side2'), sides);
    const payload = koReportPayload(seed.state, sides, { pastes: seed.pastes });

    expect(payload.matches[0].winner).toBe('side1');
    expect(payload.matches[0].team1.score).toBe(1);
    expect(payload.matches[0].kos).toEqual(playedGame.kos);
    expect(payload.score).toEqual({ team1: 1, team2: 0 });
  });

  it('keeps typed KO counts from an old save until an arrow is drawn', () => {
    const { kos: _, ...oldGame } = playedGame;
    const sides = koSideMap(null);
    const seed = koReportSeed(matchup([oldGame]), sides);
    const payload = koReportPayload(seed.state, sides, { pastes: seed.pastes });

    expect(payload.matches[0]).not.toHaveProperty('kos');
    expect(payload.matches[0].team1.pokemon['pikachu'].kills).toEqual({
      direct: 1,
      indirect: 0,
      teammate: 0,
    });
  });

  it('leaves out games nobody played and sends no games on a forfeit', () => {
    const sides = koSideMap(null);
    const state: KoMatchState = {
      ...koReportSeed(matchup(), sides).state,
      sheets: { side1: [koKey('side1', 'pikachu')], side2: [] },
    };
    expect(koReportPayload(state, sides, { pastes: { side1: '', side2: '' } }).matches).toEqual([]);

    const forfeited = koReportPayload(
      { ...state, forfeit: 'side2' },
      sides,
      { pastes: { side1: '', side2: '' }, notes: ' no show ' },
    );
    expect(forfeited).toMatchObject({
      forfeit: true,
      winner: 'side1',
      matches: [],
      notes: 'no show',
    });
  });

  it('reads a reported forfeit back as the losing side', () => {
    const sides = koSideMap(null);
    const seed = koReportSeed(
      matchup([], {
        report: {
          submittedByName: 'Coach',
          submittedAt: '2026-12-01',
          score: { team1: 0, team2: 0 },
          winner: 'side2',
          forfeit: true,
          notes: 'Away was ready',
          matches: [],
        },
      }),
      sides,
    );

    expect(seed.state.forfeit).toBe('side1');
    expect(seed.notes).toBe('Away was ready');
  });

  it('recaps a game with the bench apart and an arrow per KO', () => {
    const recap = koRecapGame(playedGame, koSideMap('side2'));

    expect(recap.rosters.side1.map(({ id }) => id)).toEqual(['gengar']);
    expect(recap.graph.states).toEqual({
      [koKey('side1', 'gengar')]: 'fainted',
      [koKey('side2', 'pikachu')]: 'played',
      [koKey('side2', 'garchomp')]: 'back',
    });
    expect(recap.graph.edges).toEqual([
      {
        from: koKey('side2', 'pikachu'),
        to: koKey('side1', 'gengar'),
        indirect: false,
        note: '',
      },
    ]);
    expect(recap.kills).toBeNull();
  });

  it('recaps an older game from its KO counts', () => {
    const recap = koRecapGame(
      {
        ...playedGame,
        kos: undefined,
        team1: {
          ...playedGame.team1,
          team: {
            pikachu: { status: 'brought', kills: { direct: 1, indirect: 1 } },
            garchomp: { status: 'brought' },
          },
        },
      },
      koSideMap(null),
    );

    expect(recap.graph.edges).toEqual([]);
    expect(recap.graph.states[koKey('side1', 'pikachu')]).toBe('played');
    expect(recap.graph.states[koKey('side1', 'garchomp')]).toBe('back');
    expect(recap.kills?.[koKey('side1', 'pikachu')]).toBe(2);
  });

  it('derives the game result from the drawn board', () => {
    const sides = koSideMap(null);
    const sheets = {
      side1: [koKey('side1', 'pikachu')],
      side2: [koKey('side2', 'gengar')],
    };
    const graph = linkKo(
      setKoState({ states: {}, edges: [] }, koKey('side1', 'pikachu'), 'played'),
      koKey('side1', 'pikachu'),
      koKey('side2', 'gengar'),
    );
    const base = koReportSeed(matchup(), sides).state;
    const payload = koReportPayload(
      { ...base, sheets, games: [graph] },
      sides,
      { pastes: { side1: '', side2: '' } },
    );

    expect(payload.matches[0]).toMatchObject({
      winner: 'side1',
      team1: { score: 1 },
      team2: { score: 0 },
    });
  });
});
