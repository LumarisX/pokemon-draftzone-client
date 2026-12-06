import {
  DashboardItem,
  DashboardRow,
  DashboardTeam,
  describeItem,
  itemTeamIndex,
  rowLink,
} from './dashboard.model';

const base = ['/', 'leagues', 'pdbl', 'tournaments', 's5'];

function team(overrides: Partial<DashboardTeam> = {}): DashboardTeam {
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

function row(overrides: Partial<DashboardRow> = {}): DashboardRow {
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
      rowLink(row({ kind: 'external', hosted: null, external: { slug: 'ext' } })).length,
    ).toBeGreaterThan(0);
  });

  it('opens the tournament when you have more than one team in it', () => {
    expect(rowLink(twoTeams)).toEqual(base);
  });
});

describe('describeItem', () => {
  const item = (overrides: Partial<DashboardItem>): DashboardItem => ({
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

  it('counts organizer work and links the manage page', () => {
    const view = describeItem(item({ kind: 'approveSignUps', tier: 'now', count: 1 }), row());
    expect(view.label).toBe('1 sign-up to review');
    expect(view.action?.link.route).toEqual([...base, 'manage', 'sign-ups']);
  });

  it('links a setup step to its settings section', () => {
    const view = describeItem(
      item({ kind: 'setup', tier: 'soon', step: 'unassigned', count: 2 }),
      row(),
    );
    expect(view.label).toBe('Place 2 teams in a pool');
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
    expect(view.label).toBe('Week 8 vs Rivals');
    expect(view.action?.link.route).toEqual([...base, 'matchups', 'm2']);
  });

  it('gives a status with nowhere to go no button', () => {
    const view = describeItem(
      item({ kind: 'signUpsClose', when: '2026-12-20T00:00:00Z' }),
      row(),
    );
    expect(view.action).toBeNull();
  });

  it('keeps the one loud button for your pick', () => {
    expect(describeItem(item({ kind: 'pick', tier: 'now' }), row()).loud).toBe(true);
    expect(
      describeItem(item({ kind: 'approveSignUps', tier: 'now', count: 2 }), row()).loud,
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
    expect(view.label).toBe('Week 3 vs Rivals');
    expect(view.action?.link.route.join('/')).toContain('mm');
  });

  it("uses the item's own team pool when you have two teams in one tournament", () => {
    const view = describeItem(item({ kind: 'pick', tier: 'now', team: 'owls' }), twoTeams);
    expect(view.action?.link.route).toEqual([...base, 'pools', 'b', 'draft']);
  });
});

describe('itemTeamIndex', () => {
  const item = (overrides: Partial<DashboardItem>): DashboardItem => ({
    kind: 'noMatch',
    tier: 'waiting',
    when: null,
    ...overrides,
  });

  it('puts organizer work on the tournament and coach work under its team', () => {
    expect(itemTeamIndex(item({ kind: 'approveSignUps', tier: 'now' }), twoTeams)).toBe(-1);
    expect(itemTeamIndex(item({ kind: 'pick', tier: 'now', team: 'owls' }), twoTeams)).toBe(1);
  });

  it('gives untagged coach items and statuses to the first team, or the tournament without one', () => {
    expect(itemTeamIndex(item({ kind: 'grade', tier: 'soon' }), twoTeams)).toBe(0);
    expect(itemTeamIndex(item({}), twoTeams)).toBe(0);
    expect(itemTeamIndex(item({}), row({ teams: [] }))).toBe(-1);
  });
});
