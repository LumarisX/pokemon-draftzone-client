import { League } from '@pdz/features/league-zone/league.interface';
import {
  crowdMarks,
  latestPlayedRound,
  narrowWindow,
  standingsStages,
  trailSlots,
} from './standings.model';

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
