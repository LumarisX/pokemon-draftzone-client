import {
  HomeItem,
  HomeRow,
  HomeTeam,
  describeItem,
  hasPlayed,
  headlineIndex,
  itemTeamIndex,
  rowLink,
} from './leagues-home.model';

const base = ['/', 'leagues', 'pdbl', 'tournaments', 's5'];

function team(overrides: Partial<HomeTeam> = {}): HomeTeam {
  return {
    slug: 'kq',
    poolSlug: 'a',
    phase: 'season',
    name: 'Kingdom Queens',
    logo: null,
    pokemon: [],
    record: null,
    form: [],
    standing: null,
    draft: null,
    ...overrides,
  };
}

function row(overrides: Partial<HomeRow> = {}): HomeRow {
  return {
    id: 'hosted:1',
    kind: 'hosted',
    roles: { coach: true, organizer: false },
    phase: 'season',
    leagueName: 'PDBL',
    tournamentName: 'Season 5',
    logo: null,
    format: null,
    ruleset: null,
    rosterSize: null,
    teams: [team()],
    hosted: { leagueSlug: 'pdbl', tournamentSlug: 's5' },
    external: null,
    items: [],
    ...overrides,
  };
}

const opponent = { name: 'Rivals', coach: null, logo: null, teamSlug: 'r' };

const twoTeams = row({
  teams: [team(), team({ slug: 'owls', poolSlug: 'b', name: 'Owls' })],
});

describe('rowLink', () => {
  it('opens your team, the organizer overview, or the external draft', () => {
    expect(rowLink(row())).toEqual([...base, 'teams', 'kq']);
    expect(
      rowLink(row({ roles: { coach: false, organizer: true }, teams: [] })),
    ).toEqual([...base, 'manage']);
    expect(
      rowLink(
        row({ kind: 'external', hosted: null, external: { slug: 'ext' } }),
      ).length,
    ).toBeGreaterThan(0);
  });

  it('opens the tournament when you have more than one team in it', () => {
    expect(rowLink(twoTeams)).toEqual(base);
  });
});

describe('describeItem', () => {
  const item = (overrides: Partial<HomeItem>): HomeItem => ({
    kind: 'noMatch',
    tier: 'waiting',
    when: null,
    ...overrides,
  });

  it('sends your pick to the pool draft board', () => {
    const view = describeItem(item({ kind: 'pick', tier: 'now' }), row());
    expect(view.action).toEqual({
      label: 'Make Your Pick',
      link: { route: [...base, 'pools', 'a', 'draft'] },
    });
  });

  it('names the opponent and links the matchup when reporting a score', () => {
    const view = describeItem(
      item({
        kind: 'reportScore',
        tier: 'now',
        matchup: { slug: 'm1', id: null, round: 'Week 6', opponent },
      }),
      row(),
    );
    expect(view.label).toBe('Report your score vs Rivals');
    expect(view.detail).toBe('Week 6');
    expect(view.action?.link.route).toEqual([...base, 'matchups', 'm1']);
  });

  it('links a score to check and a trade offer', () => {
    const score = describeItem(
      item({
        kind: 'approveScore',
        tier: 'now',
        matchup: { slug: 'm1', id: null, round: 'Round 6', opponent },
      }),
      row(),
    );
    expect(score.label).toBe('Check the score vs Rivals');
    expect(score.action?.link.route).toEqual([...base, 'matchups', 'm1']);
    const offer = describeItem(
      item({ kind: 'answerTrade', tier: 'now', count: 1 }),
      row(),
    );
    expect(offer.label).toBe('A trade offer for you');
    expect(offer.action?.link.route).toEqual([...base, 'teams', 'kq']);
  });

  it('counts organizer work and links the manage page', () => {
    const view = describeItem(
      item({ kind: 'approveSignUps', tier: 'now', count: 1 }),
      row(),
    );
    expect(view.label).toBe('1 new sign-up');
    expect(view.action?.link.route).toEqual([...base, 'manage', 'sign-ups']);
  });

  it('links a setup step to its settings section', () => {
    const view = describeItem(
      item({ kind: 'setup', tier: 'soon', step: 'unassigned', count: 2 }),
      row(),
    );
    expect(view.label).toBe('2 teams without a pool');
    expect(view.action?.link).toEqual({
      route: [...base, 'manage', 'settings'],
      fragment: 'pools',
    });
  });

  it('links a match however far off it is', () => {
    const view = describeItem(
      item({
        kind: 'match',
        tier: 'waiting',
        when: '2026-12-20T00:00:00Z',
        matchup: { slug: 'm2', id: null, round: 'Week 8', opponent },
      }),
      row(),
    );
    expect(view.lead).toBe('Next');
    expect(view.label).toBe('vs Rivals');
    expect(view.detail).toBe('Week 8');
    expect(view.opponent).toBe(opponent);
    expect(view.action?.link.route).toEqual([...base, 'matchups', 'm2']);
  });

  it('headlines the most urgent item that is not a match', () => {
    const items = [
      item({ kind: 'match', tier: 'soon' }),
      item({ kind: 'reportScore', tier: 'now' }),
    ];
    expect(headlineIndex(row({ items }))).toBe(1);
    expect(headlineIndex(row({ items: [item({ kind: 'noMatch' })] }))).toBe(-1);
    expect(
      headlineIndex(row({ items: [item({ kind: 'reviewScores', count: 2 })] })),
    ).toBe(-1);
  });

  it('gives a review the count and noun for its button', () => {
    const view = describeItem(
      item({ kind: 'approveTrades', count: 2 }),
      row({ roles: { organizer: true, coach: false } }),
    );
    expect(view.review).toEqual({
      count: 2,
      noun: 'Trades',
      what: 'trades requested',
    });
    expect(view.action?.label).toBe('Review');
  });

  it('counts a record as played only once a game is in', () => {
    expect(hasPlayed({ wins: 0, draws: 0, losses: 0 })).toBe(false);
    expect(hasPlayed({ wins: 0, draws: 0, losses: 1 })).toBe(true);
    expect(hasPlayed(null)).toBe(false);
  });

  it('gives a status with nowhere to go no button', () => {
    const view = describeItem(
      item({ kind: 'signUpsClose', when: '2026-12-20T00:00:00Z' }),
      row(),
    );
    expect(view.action).toBeNull();
  });

  it('keeps the one loud button for your pick', () => {
    expect(describeItem(item({ kind: 'pick', tier: 'now' }), row()).loud).toBe(
      true,
    );
    expect(
      describeItem(
        item({ kind: 'approveSignUps', tier: 'now', count: 2 }),
        row(),
      ).loud,
    ).toBe(false);
  });

  it('links an external match by its id', () => {
    const view = describeItem(
      item({
        kind: 'match',
        tier: 'soon',
        when: '2026-12-06T00:00:00Z',
        exactTime: true,
        matchup: { slug: null, id: 'mm', round: 'Week 3', opponent },
      }),
      row({ kind: 'external', hosted: null, external: { slug: 'ext' } }),
    );
    expect(view.label).toBe('vs Rivals');
    expect(view.action?.link.route.join('/')).toContain('mm');
  });

  it("uses the item's own team pool when you have two teams in one tournament", () => {
    const view = describeItem(
      item({ kind: 'pick', tier: 'now', team: 'owls' }),
      twoTeams,
    );
    expect(view.action?.link.route).toEqual([...base, 'pools', 'b', 'draft']);
  });
});

describe('itemTeamIndex', () => {
  const item = (overrides: Partial<HomeItem>): HomeItem => ({
    kind: 'noMatch',
    tier: 'waiting',
    when: null,
    ...overrides,
  });

  it('puts organizer work on the tournament and coach work under its team', () => {
    expect(
      itemTeamIndex(item({ kind: 'approveSignUps', tier: 'now' }), twoTeams),
    ).toBe(-1);
    expect(
      itemTeamIndex(
        item({ kind: 'pick', tier: 'now', team: 'owls' }),
        twoTeams,
      ),
    ).toBe(1);
  });

  it('gives untagged coach items and statuses to the first team, or the tournament without one', () => {
    expect(itemTeamIndex(item({ kind: 'grade', tier: 'soon' }), twoTeams)).toBe(
      0,
    );
    expect(itemTeamIndex(item({}), twoTeams)).toBe(0);
    expect(itemTeamIndex(item({}), row({ teams: [] }))).toBe(-1);
  });
});
