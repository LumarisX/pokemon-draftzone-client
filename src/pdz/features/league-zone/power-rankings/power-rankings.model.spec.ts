import {
  BallotGrade,
  boardRows,
  crowdOrder,
  gradeSpread,
  letterCounts,
  placeTeam,
  RankingTeam,
  setGrade,
  TeamCrowd,
  updateGrade,
} from './power-rankings.model';

function team(id: string): RankingTeam {
  return {
    id,
    slug: id,
    name: id,
    logo: null,
    coach: null,
    pool: 'p',
    own: false,
    roster: [],
  };
}

function grade(id: string, value: number, order: number): BallotGrade {
  return { team: id, grade: value, order };
}

const order = (grades: BallotGrade[]) =>
  [...grades].sort((a, b) => a.order - b.order).map((entry) => entry.team);

describe('boardRows', () => {
  it('puts each graded team under its letter in ballot order', () => {
    const { rows, ungraded } = boardRows(
      [team('a'), team('b'), team('c'), team('d')],
      [grade('a', 12, 1), grade('b', 10, 0), grade('c', 0, 2)],
    );
    expect(rows.find((row) => row.letter === 'A')!.teams.map((t) => t.id)).toEqual(['b', 'a']);
    expect(rows.find((row) => row.letter === 'F')!.teams.map((t) => t.id)).toEqual(['c']);
    expect(ungraded.map((t) => t.id)).toEqual(['d']);
  });
});

describe('placeTeam', () => {
  const ballot = [grade('s', 13, 0), grade('a1', 11, 1), grade('a2', 11, 2), grade('c', 5, 3)];

  it('adds a new team at the end of its letter', () => {
    const next = placeTeam(ballot, 'new', 'A', null);
    expect(order(next)).toEqual(['s', 'a1', 'a2', 'new', 'c']);
    expect(next.find((entry) => entry.team === 'new')!.grade).toBe(11);
  });

  it('inserts before a team in the row', () => {
    expect(order(placeTeam(ballot, 'c', 'A', 'a2'))).toEqual(['s', 'a1', 'c', 'a2']);
  });

  it('keeps the plus or minus when a team changes letter', () => {
    const next = placeTeam([grade('x', 12, 0)], 'x', 'B', null);
    expect(next[0].grade).toBe(9);
  });

  it('keeps factors and the blurb when moving', () => {
    const next = placeTeam(
      [{ team: 'x', grade: 8, order: 0, factors: { speed: 4 }, note: 'fast' }],
      'x',
      'A',
      null,
    );
    expect(next[0]).toMatchObject({ factors: { speed: 4 }, note: 'fast' });
  });

  it('removes a team dropped back to ungraded', () => {
    expect(order(placeTeam(ballot, 'a1', null, null))).toEqual(['s', 'a2', 'c']);
  });

  it('keeps factors and the blurb on a team dropped back to ungraded', () => {
    const next = placeTeam(
      [{ team: 'x', grade: 8, order: 0, note: 'fast' }, grade('y', 5, 1)],
      'x',
      null,
      null,
    );
    expect(order(next)).toEqual(['y', 'x']);
    expect(next.find((entry) => entry.team === 'x')).toMatchObject({ grade: null, note: 'fast' });
  });

  it('grades a team that already has factors', () => {
    const next = placeTeam(
      [{ team: 'x', grade: null, order: 1, factors: { speed: 4 } }, grade('y', 5, 0)],
      'x',
      'A',
      null,
    );
    expect(order(next)).toEqual(['x', 'y']);
    expect(next[0]).toMatchObject({ grade: 11, factors: { speed: 4 } });
  });
});

describe('setGrade', () => {
  it('changes only the modifier within the same letter', () => {
    const next = setGrade([grade('a', 11, 0), grade('b', 11, 1)], 'a', 12);
    expect(order(next)).toEqual(['a', 'b']);
    expect(next[0].grade).toBe(12);
  });

  it('moves the team to the end of a new letter', () => {
    const next = setGrade([grade('a', 11, 0), grade('b', 5, 1)], 'a', 4);
    expect(order(next)).toEqual(['b', 'a']);
    expect(next.find((entry) => entry.team === 'a')!.grade).toBe(4);
  });
});

describe('updateGrade', () => {
  it('sets factors and a blurb on one team', () => {
    const next = updateGrade([grade('a', 5, 0)], 'a', { note: 'hi' });
    expect(next[0].note).toBe('hi');
  });

  it('adds an ungraded entry for a team not graded yet', () => {
    const next = updateGrade([grade('a', 5, 0)], 'b', { factors: { speed: 3 } });
    expect(next[1]).toEqual({ team: 'b', grade: null, order: 1, factors: { speed: 3 } });
    expect(boardRows([team('b')], next).ungraded.map((t) => t.id)).toEqual(['b']);
  });
});

describe('crowdOrder', () => {
  const crowd = (id: string, rank: number | null, mean: number | null): TeamCrowd => ({
    team: id,
    ballots: rank === null ? 1 : 5,
    mean,
    median: mean,
    distribution: [],
    factors: {},
    rank,
  });

  it('lists ranked teams first, then by average, then ungraded', () => {
    const rows = crowdOrder(
      [team('none'), team('thin'), team('second'), team('first')],
      [crowd('thin', null, 12), crowd('second', 2, 8), crowd('first', 1, 9)],
    );
    expect(rows.map((row) => row.team.id)).toEqual(['first', 'second', 'thin', 'none']);
  });
});

describe('letterCounts', () => {
  it('folds plus and minus into their letter', () => {
    const distribution = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 1, 0];
    expect(letterCounts(distribution)).toEqual([
      { letter: 'S', count: 0 },
      { letter: 'A', count: 4 },
      { letter: 'B', count: 0 },
      { letter: 'C', count: 0 },
      { letter: 'D', count: 0 },
      { letter: 'F', count: 1 },
    ]);
  });
});

describe('gradeSpread', () => {
  it('keeps only the letters given, as shares of every grade', () => {
    const distribution = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 1, 0];
    expect(
      gradeSpread(distribution).map(({ letter, share }) => [letter, share]),
    ).toEqual([
      ['A', 0.8],
      ['F', 0.2],
    ]);
  });

  it('is empty with no grades', () => {
    expect(gradeSpread(new Array(14).fill(0))).toEqual([]);
  });
});
