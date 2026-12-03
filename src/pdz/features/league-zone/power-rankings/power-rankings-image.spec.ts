import {
  buildRankingImage,
  imageHeight,
  rowLayout,
  tileHeight,
} from './power-rankings-image';
import { boardRows, RankingTeam } from './power-rankings.model';

function team(id: string, pool = 'p1', size = 10): RankingTeam {
  return {
    id,
    slug: id,
    name: `Team ${id}`,
    logo: null,
    coach: `Coach ${id}`,
    pool,
    own: false,
    roster: Array.from({ length: size }, (_, index) => ({
      id: `mon${index}`,
      name: `Mon ${index}`,
    })),
  };
}

describe('power rankings image', () => {
  it('keeps every grade letter and only graded teams, in ballot order', () => {
    const teams = [team('a'), team('b'), team('c')];
    const grades = [
      { team: 'b', grade: 12, order: 0 },
      { team: 'a', grade: 11, order: 1 },
    ];
    const { rows } = boardRows(teams, grades);
    const image = buildRankingImage(rows, grades, () => null, {
      eyebrow: 'Season 4',
      detail: 'Dec 2, 2026',
    });

    expect(image.rows.map((row) => row.letter)).toEqual([
      'S',
      'A',
      'B',
      'C',
      'D',
      'F',
    ]);
    expect(image.rows[1].teams.map((entry) => [entry.name, entry.grade])).toEqual([
      ['Team b', 12],
      ['Team a', 11],
    ]);
    expect(image.rows.flatMap((row) => row.teams)).toHaveLength(2);
  });

  it('labels each team with its pool when asked', () => {
    const teams = [team('a', 'p2')];
    const grades = [{ team: 'a', grade: 5, order: 0 }];
    const { rows } = boardRows(teams, grades);
    const image = buildRankingImage(
      rows,
      grades,
      (pool) => (pool === 'p2' ? 'Pool B' : null),
      { eyebrow: null, detail: '' },
    );

    expect(image.rows[3].teams[0].pool).toBe('Pool B');
  });

  it('wraps long rosters onto a second sprite line', () => {
    expect(tileHeight(team('a', 'p1', 20))).toBeGreaterThan(
      tileHeight(team('a', 'p1', 10)),
    );
    expect(tileHeight(team('a', 'p1', 12))).toBe(
      tileHeight(team('a', 'p1', 10)),
    );
  });

  it('lays tiles two to a line, the line as tall as its tallest tile', () => {
    const layout = rowLayout([
      team('a', 'p1', 4),
      team('b', 'p1', 20),
      team('c', 'p1', 4),
    ]);

    expect(layout.lines).toEqual([
      tileHeight(team('b', 'p1', 20)),
      tileHeight(team('c', 'p1', 4)),
    ]);
    expect(rowLayout([]).height).toBeGreaterThan(0);
  });

  it('grows with the number of graded teams', () => {
    const teams = Array.from({ length: 8 }, (_, index) => team(`t${index}`));
    const few = boardRows(teams, [{ team: 't0', grade: 13, order: 0 }]);
    const many = boardRows(
      teams,
      teams.map((entry, order) => ({ team: entry.id, grade: 13, order })),
    );
    const heading = { eyebrow: null, detail: '' };

    expect(
      imageHeight(buildRankingImage(many.rows, [], () => null, heading)),
    ).toBeGreaterThan(
      imageHeight(buildRankingImage(few.rows, [], () => null, heading)),
    );
  });
});
