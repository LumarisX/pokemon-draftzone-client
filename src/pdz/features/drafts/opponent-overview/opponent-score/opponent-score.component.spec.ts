import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ReplayService } from '@pdz/features/tools/replay_analyzer/replay.service';
import { DraftService } from '@pdz/features/drafts/draft-overview/draft.service';
import {
  Match,
  Matchup,
} from '@pdz/features/drafts/matchup-overview/matchup.model';
import { OpponentScoreComponent } from './opponent-score.component';
import {
  KoGraph,
  KoSheets,
  keepSheet,
  koKey,
  linkKo,
} from '@pdz/shared/widgets/ko-score/ko-graph.model';
import { KoMatchState, addKoGame } from '@pdz/shared/widgets/ko-score/ko-match';

const a = (id: string) => koKey('side1', id);
const b = (id: string) => koKey('side2', id);

function roster(...ids: string[]) {
  return ids.map((id) => ({ id, name: id }));
}

function matchupWith(
  matches: Match[] = [],
  extra: Partial<Matchup> = {},
): Matchup {
  return {
    _id: 'matchup-1',
    leagueName: 'Spring Cup',
    stage: 'Round 1',
    matches,
    score: null,
    aTeam: {
      teamName: 'Team A',
      paste: '',
      team: roster('pikachu', 'charizard', 'garchomp', 'rotomwash', 'toxapex'),
    },
    bTeam: {
      teamName: 'Team B',
      paste: '',
      team: roster('gengar', 'snorlax', 'dragapult'),
    },
    ...extra,
  } as unknown as Matchup;
}

describe('OpponentScoreComponent', () => {
  let component: any;

  function setup(
    matchup: Matchup = matchupWith(),
    getMatchup = () => of(matchup),
  ) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [OpponentScoreComponent],
      providers: [
        {
          provide: DraftService,
          useValue: { getMatchup, scoreMatchup: () => of(null) },
        },
        {
          provide: ReplayService,
          useValue: { analyzeReplayV2: () => of(null) },
        },
        {
          provide: Router,
          useValue: { navigate: () => Promise.resolve(true) },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            parent: { snapshot: { paramMap: { get: () => 'team-1' } } },
            queryParams: of({ matchup: 'matchup-1' }),
          },
        },
      ],
    });

    component = TestBed.createComponent(OpponentScoreComponent)
      .componentInstance;
    component.ngOnInit();
  }

  function state(): KoMatchState {
    return component.state();
  }

  function update(change: (current: KoMatchState) => KoMatchState) {
    component.state.set(change(state()));
  }

  function setSheets(sheets: KoSheets) {
    update((current) => ({
      ...current,
      sheets,
      games: current.games.map((graph) => keepSheet(graph, sheets)),
    }));
  }

  function setGraph(index: number, graph: KoGraph) {
    update((current) => ({
      ...current,
      games: current.games.map((entry, i) => (i === index ? graph : entry)),
    }));
  }

  function payload() {
    return component.buildPayload(component.matchup());
  }

  it('starts with one empty game for a matchup with nothing entered', () => {
    setup();

    expect(state().sheets).toEqual({ side1: [], side2: [] });
    expect(state().games).toHaveLength(1);
    expect(payload().matches[0].aTeam.stats).toEqual([]);
  });

  it('shows an error state when the matchup does not load', () => {
    setup(matchupWith(), () => throwError(() => new Error('down')));

    expect(component.loadFailed()).toBe(true);
    expect(component.matchup()).toBeNull();
  });

  it('stores every sheet Pokémon in every game and leaves the rest of the roster out', () => {
    setup();
    setSheets({
      side1: [a('pikachu'), a('garchomp')],
      side2: [b('gengar')],
    });
    update(addKoGame);
    setGraph(0, linkKo(state().games[0], a('pikachu'), b('gengar')));

    const [first, second] = payload().matches;

    expect(first.aTeam.stats).toEqual([
      ['pikachu', { kills: 1, indirect: 0, teammate: 0, status: 'survived' }],
      ['garchomp', { kills: 0, indirect: 0, teammate: 0, status: 'brought' }],
    ]);
    expect(first.bTeam.stats).toEqual([
      ['gengar', { kills: 0, indirect: 0, teammate: 0, status: 'fainted' }],
    ]);
    expect(first.kos).toEqual([
      {
        victim: { team: 'b', pokemon: 'gengar' },
        attacker: { team: 'a', pokemon: 'pikachu' },
        indirect: false,
      },
    ]);
    expect(first.winner).toBe('a');
    expect(
      second.aTeam.stats.map(([id, stat]: any) => [id, stat.status]),
    ).toEqual([
      ['pikachu', 'brought'],
      ['garchomp', 'brought'],
    ]);
    expect(second.kos).toEqual([]);
  });

  it('builds the sheet from every game a classic save recorded, in roster order', () => {
    setup(
      matchupWith([
        {
          aTeam: {
            score: 1,
            stats: [['garchomp', { kills: 2, status: 'survived' }]],
          },
          bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
        },
        {
          aTeam: {
            score: 1,
            stats: [['pikachu', { kills: 1, status: 'survived' }]],
          },
          bTeam: { score: 0, stats: [['snorlax', { status: 'fainted' }]] },
        },
      ]),
    );

    expect(state().sheets).toEqual({
      side1: [a('pikachu'), a('garchomp')],
      side2: [b('gengar'), b('snorlax')],
    });
  });

  it('keeps classic KO counts until an arrow is drawn, then counts only the arrows', () => {
    setup(
      matchupWith([
        {
          aTeam: {
            score: 1,
            stats: [['pikachu', { kills: 2, indirect: 1, status: 'survived' }]],
          },
          bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
        },
      ]),
    );

    let match = payload().matches[0];
    expect(match.kos).toBeUndefined();
    expect(match.aTeam.stats[0][1]).toMatchObject({ kills: 2, indirect: 1 });

    setGraph(0, linkKo(state().games[0], a('pikachu'), b('gengar')));

    match = payload().matches[0];
    expect(match.kos).toHaveLength(1);
    expect(match.aTeam.stats[0][1]).toMatchObject({ kills: 1, indirect: 0 });
  });

  it('brings back the arrows a KO map saved', () => {
    const kos = [
      {
        victim: { team: 'b' as const, pokemon: 'gengar' },
        attacker: { team: 'a' as const, pokemon: 'pikachu' },
        indirect: true,
        note: 'Toxic',
      },
    ];
    setup(
      matchupWith([
        {
          aTeam: {
            score: 1,
            stats: [['pikachu', { indirect: 1, status: 'survived' }]],
          },
          bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
          kos,
        },
      ]),
    );

    expect(state().games[0].edges).toEqual([
      { from: a('pikachu'), to: b('gengar'), indirect: true, note: 'Toxic' },
    ]);
    expect(state().gameOverrides[0]).toBeNull();
    expect(payload().matches[0].kos).toEqual(kos);
  });

  it('reads a saved score or winner that disagrees with the survivors as an override', () => {
    setup(
      matchupWith([
        {
          aTeam: { score: 3, stats: [['pikachu', { status: 'survived' }]] },
          bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
          winner: 'a',
        },
        {
          aTeam: { score: 1, stats: [['pikachu', { status: 'survived' }]] },
          bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
          winner: 'b',
        },
      ]),
    );

    expect(state().gameOverrides).toEqual([
      { score: { side1: 3, side2: 0 }, winner: null },
      { score: null, winner: 'side2' },
    ]);

    const [first, second] = payload().matches;
    expect([first.aTeam.score, first.bTeam.score, first.winner]).toEqual([
      3,
      0,
      'a',
    ]);
    expect(second.winner).toBe('b');
  });

  it('round-trips a match override across several games', () => {
    setup(
      matchupWith(
        [
          {
            aTeam: { score: 1, stats: [['pikachu', { status: 'survived' }]] },
            bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
          },
          {
            aTeam: { score: 1, stats: [['pikachu', { status: 'survived' }]] },
            bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
          },
        ],
        { scoreOverride: [1, 2], winnerOverride: 'b' },
      ),
    );

    expect(state().matchOverride).toEqual({
      score: { side1: 1, side2: 2 },
      winner: 'side2',
    });
    expect(payload()).toMatchObject({
      scoreOverride: [1, 2],
      winnerOverride: 'b',
    });
  });

  it('sends a single game winner that the score cannot show as the winner override', () => {
    setup();
    setSheets({ side1: [a('pikachu')], side2: [b('gengar')] });
    update((current) => ({
      ...current,
      gameOverrides: [{ score: null, winner: 'side2' }],
    }));

    expect(payload()).toMatchObject({
      scoreOverride: null,
      winnerOverride: 'b',
    });
  });

  it('round-trips a forfeit and keeps the games it hides', () => {
    setup(
      matchupWith(
        [
          {
            aTeam: { score: 1, stats: [['pikachu', { status: 'survived' }]] },
            bTeam: { score: 0, stats: [['gengar', { status: 'fainted' }]] },
          },
        ],
        { forfeitedBy: 'b' },
      ),
    );

    expect(state().forfeit).toBe('side2');
    expect(payload().forfeitedBy).toBe('b');
    expect(payload().matches).toHaveLength(1);

    update((current) => ({ ...current, forfeit: 'both' }));
    expect(payload().forfeitedBy).toBe('both');

    update((current) => ({ ...current, forfeit: null }));
    expect(payload().forfeitedBy).toBeNull();
  });

  it('saves the edited team links', () => {
    setup(matchupWith([], { aTeam: { ...matchupWith().aTeam, paste: 'old' } }));

    expect(component.pastes()).toEqual({ side1: 'old', side2: '' });
    component.setPastes({ side1: 'old', side2: ' https://pokepast.es/abc ' });

    expect(payload()).toMatchObject({
      aTeamPaste: 'old',
      bTeamPaste: 'https://pokepast.es/abc',
    });
  });

  it('drops a Pokémon taken off the sheet from every game, arrows included', () => {
    setup();
    setSheets({ side1: [a('pikachu')], side2: [b('gengar')] });
    setGraph(0, linkKo(state().games[0], a('pikachu'), b('gengar')));

    setSheets({ side1: [a('pikachu')], side2: [] });

    expect(state().games[0].edges).toEqual([]);
    expect(payload().matches[0].bTeam.stats).toEqual([]);
  });
});
