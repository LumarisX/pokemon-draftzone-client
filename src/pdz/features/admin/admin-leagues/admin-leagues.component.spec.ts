import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import {
  AdminService,
  AdminTournamentRow,
  LeagueOverview,
  LeagueTimeSeries,
} from '../admin.service';
import { AdminLeaguesComponent } from './admin-leagues.component';
import {
  activityText,
  attentionText,
  filterTournaments,
  funnelRows,
  sortTournaments,
} from './admin-leagues.model';

function row(overrides: Partial<AdminTournamentRow> = {}): AdminTournamentRow {
  return {
    slug: 's1',
    name: 'Season 1',
    league: {
      slug: 'kanto',
      name: 'Kanto Cup',
      owner: { name: 'Red', profileId: 'a1b2c3d4e5f6a1b2c3d4e5f6' },
    },
    phase: 'matches',
    phaseLabel: 'Matches',
    active: true,
    completed: false,
    visibility: 'public',
    advertised: false,
    viewable: true,
    createdAt: '2026-10-01T00:00:00.000Z',
    lastActivityAt: '2026-12-10T00:00:00.000Z',
    teams: 8,
    maxTeams: 16,
    pendingApplications: 0,
    matches: 20,
    playedMatches: 10,
    attention: [],
    ...overrides,
  };
}

const LATE = row({
  slug: 's2',
  name: 'Season 2',
  visibility: 'private',
  viewable: false,
  attention: [{ key: 'season-stalled', days: 15, count: 4 }],
});
const DONE = row({
  slug: 's3',
  name: 'Season 10',
  phase: 'completed',
  phaseLabel: 'Completed',
  active: false,
  completed: true,
});

const NOTHING = { current: 0, previous: 0 };

const OVERVIEW: LeagueOverview = {
  generatedAt: '2026-12-17T12:00:00.000Z',
  quietDays: 30,
  periodDays: 30,
  summary: {
    leagues: 2,
    emptyLeagues: 1,
    tournaments: 3,
    activeTournaments: 2,
    completedTournaments: 1,
    hosts: 1,
    activeHosts: 1,
    returningHosts: 1,
    teams: 24,
    droppedTeams: 0,
    activeCoaches: 16,
  },
  period: {
    leagues: NOTHING,
    tournaments: NOTHING,
    signUps: { current: 12, previous: 5 },
    picks: NOTHING,
    matches: NOTHING,
  },
  funnel: [
    { step: 'created', reached: 3, quiet: 0 },
    { step: 'signups', reached: 2, quiet: 1 },
    { step: 'drafted', reached: 1, quiet: 0 },
    { step: 'played', reached: 1, quiet: 0 },
    { step: 'completed', reached: 1, quiet: 0 },
  ],
  phases: [{ label: 'Matches', count: 2 }],
  sizes: [{ label: '8–11', count: 3 }],
  formats: [{ label: 'Singles', count: 3 }],
  rulesets: [],
  tournaments: [row(), LATE, DONE],
  emptyLeagues: [
    {
      slug: 'johto',
      name: 'Johto League',
      owner: { name: 'Deleted User', profileId: null },
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ],
};

const SERIES: LeagueTimeSeries = {
  bucket: 'week',
  tournaments: [],
  signUps: [],
  picks: [],
  matches: [],
};

describe('admin leagues model', () => {
  it('says what is wrong in one line', () => {
    expect(attentionText({ key: 'draft-stuck', days: 1, count: null })).toBe(
      'No pick in 1 day',
    );
    expect(attentionText({ key: 'season-stalled', days: 15, count: 1 })).toBe(
      '1 late match, no result in 15 days',
    );
    expect(
      attentionText({ key: 'applicants-waiting', days: 9, count: 3 }),
    ).toBe('3 sign-ups waiting, oldest 9 days');
  });

  it('counts activity in days', () => {
    const now = new Date('2026-12-17T12:00:00.000Z');
    expect(activityText('2026-12-17T01:00:00.000Z', now)).toBe('Today');
    expect(activityText('2026-12-16T01:00:00.000Z', now)).toBe('Yesterday');
    expect(activityText('2026-12-10T01:00:00.000Z', now)).toBe('7 days ago');
  });

  it('shows each step as a share of everything created', () => {
    expect(
      funnelRows(OVERVIEW).map(({ share, note }) => [share, note]),
    ).toEqual([
      [100, null],
      [67, '1 stopped here'],
      [33, null],
      [33, null],
      [33, null],
    ]);
  });

  it('filters by state and searches name, league and host', () => {
    const rows = OVERVIEW.tournaments;
    const slugs = (filter: 'attention' | 'active' | 'all', query = '') =>
      filterTournaments(rows, filter, query).map(({ slug }) => slug);
    expect(slugs('attention')).toEqual(['s2']);
    expect(slugs('active')).toEqual(['s1', 's2']);
    expect(slugs('all', ' RED ')).toEqual(['s1', 's2', 's3']);
    expect(slugs('all', 'season 10')).toEqual(['s3']);
  });

  it('sorts season numbers as numbers', () => {
    expect(
      sortTournaments([DONE, LATE, row()], 'tournament', 'asc').map(
        ({ name }) => name,
      ),
    ).toEqual(['Season 1', 'Season 2', 'Season 10']);
  });
});

describe('AdminLeaguesComponent', () => {
  let admin: { getLeagueOverview: jest.Mock; getLeagueTimeSeries: jest.Mock };

  async function open(url: string): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'admin/leagues', component: AdminLeaguesComponent },
        ]),
        { provide: AdminService, useValue: admin },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    return harness.routeNativeElement!;
  }

  beforeEach(() => {
    admin = {
      getLeagueOverview: jest.fn(() => of(OVERVIEW)),
      getLeagueTimeSeries: jest.fn(() => of(SERIES)),
    };
  });

  it('opens on the overview', async () => {
    const page = await open('/admin/leagues');
    expect(page.textContent).toContain('Last 30 Days');
    expect(page.textContent).toContain('5 before that');
    expect(page.querySelector('table')).toBeNull();
  });

  it('lists what needs attention and links only what can be opened', async () => {
    const page = await open('/admin/leagues?view=tournaments');
    const [tournaments, leagues] = Array.from(page.querySelectorAll('table'));
    const links = Array.from(tournaments.querySelectorAll('a')).map((link) =>
      link.getAttribute('href'),
    );

    expect(tournaments.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(tournaments.textContent).toContain(
      '4 late matches, no result in 15 days',
    );
    expect(links).toEqual([
      '/leagues/kanto',
      '/admin/accounts?account=a1b2c3d4e5f6a1b2c3d4e5f6',
    ]);
    expect(leagues.textContent).toContain('Johto League');
  });

  it('keeps the view in the address', async () => {
    const page = await open('/admin/leagues');
    const option = Array.from(
      page.querySelectorAll<HTMLElement>('[role=radio]'),
    ).find((element) => element.textContent?.includes('Tournaments'));
    option!.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(TestBed.inject(Router).url).toBe('/admin/leagues?view=tournaments');
  });

  it('offers to try again when the overview fails', async () => {
    admin.getLeagueOverview.mockReturnValueOnce(throwError(() => new Error()));
    const page = await open('/admin/leagues');
    expect(page.textContent).toContain('Could not load the league overview.');

    page.querySelector<HTMLElement>('pdz-empty-state button')!.click();
    expect(admin.getLeagueOverview).toHaveBeenCalledTimes(2);
  });
});
