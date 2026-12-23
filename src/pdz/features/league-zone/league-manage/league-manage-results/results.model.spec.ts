import { League } from '@pdz/features/league-zone/league.interface';
import {
  activeRoundIndex,
  nextSlug,
  searchGroups,
  toResultRounds,
  todoGroups,
} from './results.model';

const NOW = new Date('2026-12-17T12:00:00Z').getTime();

function team(name: string): League.MatchupSide {
  return {
    id: name,
    slug: name,
    name,
    coach: `${name}-coach`,
    from: null,
    score: 0,
    draft: [],
  } as unknown as League.MatchupSide;
}

function match(
  slug: string,
  extra: Partial<League.Matchup> = {},
): League.Matchup {
  return {
    id: slug,
    slug,
    label: slug,
    team1: team(`${slug}a`),
    team2: team(`${slug}b`),
    matches: [],
    ...extra,
  };
}

function reported(submittedAt: string): Partial<League.Matchup> {
  return {
    status: 'pending',
    report: {
      submittedByName: 'Misty',
      submittedAt,
      score: { team1: 2, team2: 1 },
      winner: 'side1',
    },
  };
}

function rounds(
  weeks: League.Matchup[][],
  deadlines: (string | null)[] = [],
): League.ScheduleRound[] {
  return weeks.map((matchups, index) => ({
    _id: `r${index}`,
    name: `Week ${index + 1}`,
    matchDeadline: deadlines[index] ?? null,
    stages: [
      { _id: 's', slug: 's', name: 'Season', type: 'round-robin', matchups },
    ],
  }));
}

const slugs = (groups: ReturnType<typeof todoGroups>) =>
  groups.map((group) => [group.id, group.rows.map((row) => row.slug)]);

describe('results model', () => {
  it("leaves a report with the opponent out of To Do until it's the organizers'", () => {
    const withReviewer = (
      slug: string,
      report: Partial<NonNullable<League.Matchup['report']>>,
    ) => {
      const base = reported('2026-12-15T00:00:00Z');
      return match(slug, { ...base, report: { ...base.report!, ...report } });
    };
    const view = toResultRounds(
      rounds([
        [
          withReviewer('m1', { reviewer: 'opponent' }),
          withReviewer('m2', {
            reviewer: 'organizers',
            dispute: { at: '2026-12-16T00:00:00Z', reason: 'Wrong score' },
          }),
        ],
      ]),
    );
    const groups = todoGroups(view, 0, NOW);
    expect(slugs(groups)).toEqual([['reports', ['m2']]]);
    expect(groups[0].rows[0].meta).toContain('Disputed');
    expect(view[0].rows[0].meta).toContain('With opponent');
  });

  it('puts reports first, oldest first, from any week', () => {
    const view = toResultRounds(
      rounds([
        [match('m1', reported('2026-12-16T00:00:00Z')), match('m2')],
        [match('m3')],
        [match('m4', reported('2026-12-15T00:00:00Z'))],
      ]),
    );
    expect(slugs(todoGroups(view, 0, NOW))).toEqual([
      ['reports', ['m4', 'm1']],
      ['r0', ['m2']],
    ]);
  });

  it('leaves out future weeks unless the match or the deadline has passed', () => {
    const view = toResultRounds(
      rounds(
        [
          [match('m1', { winner: 'side1' })],
          [match('m2')],
          [match('m3'), match('m4', { scheduledDate: '2026-12-16T00:00:00Z' })],
          [match('m5')],
        ],
        [null, null, null, '2026-12-10T00:00:00Z'],
      ),
    );
    expect(slugs(todoGroups(view, 1, NOW))).toEqual([
      ['r1', ['m2']],
      ['r2', ['m4']],
      ['r3', ['m5']],
    ]);
  });

  it('takes a match off the list until its own new deadline passes', () => {
    const view = toResultRounds(
      rounds(
        [
          [
            match('m1', { deadline: '2026-12-10T00:00:00Z', late: true }),
            match('m2', {
              deadline: '2026-12-20T12:00:00Z',
              ownDeadline: true,
            }),
          ],
        ],
        ['2026-12-10T00:00:00Z'],
      ),
    );
    expect(view[0].rows.map((row) => row.meta)).toEqual([
      'm1 · Late',
      'm2 · Due Dec 20',
    ]);
    expect(slugs(todoGroups(view, 0, NOW))).toEqual([['r0', ['m1']]]);
    const later = new Date('2026-12-21T00:00:00Z').getTime();
    expect(slugs(todoGroups(view, 0, later))).toEqual([['r0', ['m1', 'm2']]]);
  });

  it('falls back to the first unfinished week when no week is live', () => {
    const view = toResultRounds(
      rounds([[match('m1', { winner: 'draw' })], [match('m2')], [match('m3')]]),
    );
    expect(activeRoundIndex(view, -1)).toBe(1);
    expect(activeRoundIndex(view, 2)).toBe(2);
  });

  it('shows the reported score while a report waits', () => {
    const [round] = toResultRounds(
      rounds([[match('m1', reported('2026-12-16T00:00:00Z'))]]),
    );
    expect(round.rows[0]).toMatchObject({
      state: 'report',
      team1: { score: 2, result: 'win' },
      team2: { score: 1, result: 'loss' },
    });
    expect(round.finished).toBe(0);
  });

  it('names the week for a queued report and flags it inside its week', () => {
    const view = toResultRounds(
      rounds([[match('m1', reported('2026-12-16T00:00:00Z'))]]),
    );
    expect(view[0].rows[0].meta).toBe('m1 · Needs review');
    expect(todoGroups(view, 0, NOW)[0].rows[0].meta).toBe('Week 1 · m1');
  });

  it('finds matches by team or coach in every week', () => {
    const view = toResultRounds(rounds([[match('m1')], [match('m2')]]));
    expect(slugs(searchGroups(view, 'M2B-coach', NOW))).toEqual([
      ['r1', ['m2']],
    ]);
  });

  it('moves to the row after the handled one, wrapping to the first', () => {
    const view = toResultRounds(
      rounds([[match('m1'), match('m2'), match('m3')]]),
    );
    const groups = todoGroups(view, 0, NOW);
    expect(nextSlug(groups, 'm1')).toBe('m2');
    expect(nextSlug(groups, 'm3')).toBe('m1');
    expect(nextSlug([], 'm1')).toBeNull();
  });
});
