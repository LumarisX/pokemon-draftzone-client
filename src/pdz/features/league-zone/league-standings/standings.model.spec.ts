import { League } from '@pdz/features/league-zone/league.interface';
import {
  crowdMarks,
  latestPlayedRound,
  leaderBoards,
  narrowWindow,
  pokemonSlots,
  pokemonRows,
  standingsStages,
  trailSlots,
} from './standings.model';

function mon(
  id: string,
  brought: number,
  kills: number,
  deaths: number,
  rounds?: League.PokemonStanding['rounds'],
): League.PokemonStanding {
  return {
    id,
    name: id,
    coach: '',
    teamName: `Team ${id}`,
    teamId: id,
    record: { brought, kills, deaths, diff: kills - deaths },
    rounds,
  };
}

describe('leaderBoards', () => {
  const rows = pokemonRows(
    [
      mon('bench', 0, 0, 0),
      mon('once', 1, 0, 0),
      mon('iron', 6, 4, 1),
      mon('glass', 8, 9, 6),
      mon('steady', 8, 5, 2),
    ],
    false,
  );
  const board = (id: string) =>
    leaderBoards(rows).find((candidate) => candidate.id === id)!;

  it('ranks survival only among Pokémon with enough games', () => {
    expect(board('survival').note).toBe('4+ games');
    expect(board('survival').entries.map((entry) => entry.row.id)).toEqual([
      'iron',
      'steady',
      'glass',
    ]);
    expect(board('survival').entries[0].display).toBe('83%');
  });

  it('never lists a Pokémon that was not brought', () => {
    for (const leaders of leaderBoards(rows))
      expect(leaders.entries.map((entry) => entry.row.id)).not.toContain(
        'bench',
      );
  });
});

describe('pokemonSlots', () => {
  const rounds = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5'].map(
    (name) => ({ name }),
  );
  const row = mon('a', 3, 3, 2, [
    null,
    { games: 2, kills: 1, deaths: 1, opponent: 'Team b', matchupSlug: 'm2' },
    { games: 1, kills: 2, deaths: 1 },
  ]);

  it('colors a played round by its KOs against faints and names the opponent', () => {
    const slots = pokemonSlots(row, null, rounds, 3, 2);
    expect(slots.map((slot) => slot.result)).toEqual([null, 'draw', 'win']);
    expect(slots.map((slot) => slot.label)).toEqual([
      'Week 1: not brought',
      'Week 2: 1 KO, 1 faint in 2 games vs Team b',
      'Week 3: 2 KOs, 1 faint',
    ]);
  });

  it("shows the team's unplayed rounds like the team ribbon", () => {
    const slots = pokemonSlots(
      row,
      [
        { outcome: 'w', score: 1, opponent: { name: 'Team c', teamSlug: 'c' } },
        { outcome: 'l', score: -1 },
        { outcome: 'w', score: 1 },
        {
          outcome: 't',
          score: 0,
          opponent: { name: 'Team d', teamSlug: 'd' },
          matchupSlug: 'm4',
        },
        null,
      ],
      rounds,
      5,
      2,
    );
    expect(slots.map((slot) => slot.kind)).toEqual([
      'benched',
      'played',
      'played',
      'upcoming',
      'open',
    ]);
    expect(slots[0].label).toBe('Week 1: not brought vs Team c');
    expect(slots[3].label).toBe('Week 4: vs Team d');
    expect(slots[3].matchupSlug).toBe('m4');
    expect(slots[4].label).toBe('Week 5: no match');
  });

  it('adds up rounds when a Pokémon is combined across teams', () => {
    const [row] = pokemonRows(
      [
        mon('a', 1, 1, 0, [{ games: 1, kills: 1, deaths: 0 }]),
        { ...mon('a', 1, 0, 1, [{ games: 1, kills: 0, deaths: 1 }]), teamId: 'b' },
      ],
      true,
    );
    expect(row.rounds).toEqual([{ games: 2, kills: 1, deaths: 1 }]);
  });
});

function table(teams: number): League.TeamStandingsTable {
  return {
    diffMode: 'game',
    teams: Array.from({ length: teams }, (_, index) => ({
      id: `${index}`,
      name: `Team ${index}`,
      coach: '',
      results: [],
      streak: 0,
      wins: 0,
      losses: 0,
      gameDiff: 0,
      pokemonDiff: 0,
    })),
  };
}

function view(teams: number): League.StandingsView {
  return { teamStandings: table(teams), pokemonStandings: [] };
}

describe('standingsStages', () => {
  it('gives each league-play stage its own table and skips brackets', () => {
    const stages = standingsStages({
      filters: [
        { value: 'all', label: 'All Stages' },
        { value: 'east', label: 'East', type: 'round-robin' },
        {
          value: 'west',
          label: 'West',
          type: 'round-robin',
          cuts: [{ after: 2, label: 'Playoffs' }],
        },
        { value: 'playoffs', label: 'Playoffs', type: 'double-elimination' },
      ],
      views: { all: view(4), east: view(2), west: view(2), playoffs: view(4) },
    });
    expect(stages.map((stage) => [stage.id, stage.cuts.length])).toEqual([
      ['east', 0],
      ['west', 1],
    ]);
  });

  it('falls back to the combined table when no stage has teams', () => {
    const stages = standingsStages({
      filters: [{ value: 'all', label: 'All Stages' }],
      views: { all: view(3) },
    });
    expect(stages.map((stage) => stage.id)).toEqual(['teams']);
  });
});

describe('trail', () => {
  it('keeps the latest rounds and the next one on narrow screens', () => {
    expect(narrowWindow(9, 5)).toEqual({ start: 2, end: 6 });
    expect(narrowWindow(9, 8)).toEqual({ start: 4, end: 8 });
    expect(narrowWindow(9, -1)).toEqual({ start: 0, end: 0 });
  });

  it('finds the latest round anyone played', () => {
    const played = table(2);
    played.teams[1].results = [null, { outcome: 'w', score: 1 }, { outcome: 't', score: 0 }];
    expect(latestPlayedRound([played])).toBe(1);
  });

  it('pads to the round count and labels a missing match', () => {
    const slots = trailSlots([{ outcome: 'd', score: 0, for: 1, against: 1 }], [
      { name: 'Week 1' },
      { name: '' },
    ], 0);
    expect(slots.map((slot) => [slot.kind, slot.letter, slot.label])).toEqual([
      ['played', 'D', 'Week 1: Drew 1–1'],
      ['open', '', 'Round 2: no match'],
    ]);
  });
});

describe('crowdMarks', () => {
  const crowd = [
    { team: 'a', median: 4, rank: 1 },
    { team: 'b', median: 2, rank: null },
  ];

  it('prefers the preseason snapshot when one was taken', () => {
    const marks = crowdMarks({
      crowd,
      preseason: { teams: [{ team: 'a', median: 3, rank: 2 }] },
    });
    expect(marks.get('a')).toEqual({ grade: 3, rank: 2, of: 1, preseason: true });
  });

  it('leaves out teams without enough grades', () => {
    const marks = crowdMarks({ crowd, preseason: null });
    expect([...marks.keys()]).toEqual(['a']);
  });
});
