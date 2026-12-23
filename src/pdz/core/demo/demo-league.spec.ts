import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { environment } from '@pdz/environments/environment';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEMO_EARLY_TEAMS,
  DEMO_LEAGUE_SLUG,
  DEMO_STAGES,
  DEMO_VIEWS,
  DemoStageKey,
  parseDemoUrl,
  stageHasPage,
} from './demo-league';
import { demoLeagueInterceptor } from './demo-league.interceptor';
import { DemoFile, filterLog, freshDates } from './demo-responses';
import {
  DemoUrlSerializer,
  toRoutedUrl,
  toShownUrl,
} from './demo-url-serializer';

const SERVER = `${environment.tls ? 'https' : 'http'}://${environment.apiUrl}`;
const DAY = 24 * 60 * 60 * 1000;

function recorded(name: string): DemoFile {
  return JSON.parse(
    readFileSync(
      join(process.cwd(), 'src/assets/demo', `${name}.json`),
      'utf8',
    ),
  );
}

describe('demo addresses', () => {
  it.each([
    ['/demo', '/leagues/demo-league', '/demo/leagues'],
    ['/demo/leagues', '/leagues/demo-league', '/demo/leagues'],
    ['/demo/organizer', '/leagues/demo-organizer', '/demo/organizer'],
    [
      '/demo/organizer/draft/manage/settings#clock',
      '/leagues/demo-organizer/tournaments/draft/manage/settings#clock',
      '/demo/organizer/draft/manage/settings#clock',
    ],
    [
      '/demo/leagues/hall-of-fame',
      '/leagues/demo-league/hall-of-fame',
      '/demo/leagues/hall-of-fame',
    ],
    [
      '/demo/leagues/mid-season/teams/dallas-starmies?tab=a#b',
      '/leagues/demo-league/tournaments/mid-season/teams/dallas-starmies?tab=a#b',
      '/demo/leagues/mid-season/teams/dallas-starmies?tab=a#b',
    ],
  ])('routes %s', (typed, routed, shown) => {
    expect(toRoutedUrl(typed)).toBe(routed);
    expect(toShownUrl(routed)).toBe(shown);
    const serializer = new DemoUrlSerializer();
    expect(serializer.serialize(serializer.parse(typed))).toBe(shown);
  });

  it.each([
    '/',
    '/demolition',
    '/demo/planner',
    '/leagues/demo-league-two',
    '/leagues/demo/tournaments/draft',
    '/leagues/pdbl/tournaments/draft',
  ])('leaves %s alone', (url) => {
    expect(toRoutedUrl(url)).toBe(url);
    expect(toShownUrl(url)).toBe(url);
  });

  it('reads the stage and page back out of an address', () => {
    const at = parseDemoUrl('/demo/leagues/playoffs/teams/a?x=1');
    expect(at?.stage?.key).toBe('playoffs');
    expect(at?.page).toBe('teams/a');
    expect(at?.view).toBe('coach');
    expect(parseDemoUrl('/demo/organizer/draft/manage')).toMatchObject({
      view: 'organizer',
      page: 'manage',
    });
    expect(parseDemoUrl('/leagues/x')).toBeNull();
  });
});

describe('recorded stages', () => {
  const stages = DEMO_STAGES.map(
    (stage) =>
      [stage.key, stage.home.coach, recorded(`league/${stage.key}`)] as const,
  );

  it.each(stages)(
    '%s only offers pages that were recorded',
    (key, home, file) => {
      const has = (path: string) => path in file.responses;
      const everyMatchup = Object.keys(
        recorded('league/finished').responses,
      ).filter((path) => path.startsWith('matchups/'));
      for (const path of everyMatchup)
        expect([path, stageHasPage(key, path)]).toEqual([path, has(path)]);
      for (const team of Object.keys(recorded('league/draft').responses).filter(
        (path) => /^teams\/(?!by-pool)[^/]+$/.test(path),
      ))
        expect([team, stageHasPage(key, team)]).toEqual([team, has(team)]);
      expect(stageHasPage(key, home)).toBe(true);
    },
  );

  it('knows which teams had signed up', () => {
    for (const team of DEMO_EARLY_TEAMS)
      expect(recorded('league/sign-ups').responses).toHaveProperty([
        `teams/${team}`,
      ]);
  });

  it('opens mid-season on your own next match', () => {
    const home = DEMO_STAGES.find(({ key }) => key === 'mid-season')!.home
      .coach;
    const match = recorded('league/mid-season').responses[home] as {
      viewer: { side: string | null };
      matches: unknown[];
      scheduledDate: string;
    };
    const { recordedAt } = recorded('league/mid-season');
    expect(
      Date.parse(match.scheduledDate) - Date.parse(recordedAt),
    ).toBeGreaterThanOrEqual(DAY);
    expect(match.viewer.side).toBeTruthy();
    expect(match.matches).toEqual([]);
  });

  it('has a file for everything it points to', () => {
    for (const file of DEMO_VIEWS.flatMap(({ files }) =>
      DEMO_STAGES.map(({ key }) => recorded(`${files}/${key}`)),
    ))
      for (const name of new Set(Object.values(file.files ?? {})))
        expect(recorded(name)).toBeTruthy();
  });
});

describe('organizer recording', () => {
  const file = (stage: DemoStageKey) =>
    recorded(`organizer/${stage}`).responses as Record<string, any>;

  it.each(DEMO_STAGES)(
    '$key is seen by an organizer without a team',
    ({ key }) => {
      expect(file(key)['roles']).toContain('organizer');
      expect(file(key)['settings']).toBeTruthy();
      expect(file(key)['info'].leagueSlug ?? 'demo-organizer').toBe(
        'demo-organizer',
      );
    },
  );

  it('has something waiting on the organizer', () => {
    const statuses = file('sign-ups')['coaches'].signups.map(
      (entry: { status: string }) => entry.status,
    );
    expect(statuses).toContain('pending');
    const text = JSON.stringify(file('mid-season')['schedule']);
    expect(text).toContain('"status":"pending"');
    expect(JSON.stringify(file('mid-season')['trades'])).toContain('PENDING');
  });

  it('never links back to the coach view', () => {
    for (const { key } of DEMO_STAGES)
      expect(JSON.stringify(file(key))).not.toContain('demo-league');
  });
});

describe('team logos', () => {
  it('ships every logo the recordings use', () => {
    const assets = join(process.cwd(), 'src');
    const demo = join(assets, 'assets/demo');
    const logos = new Set(
      (readdirSync(demo, { recursive: true }) as string[])
        .filter((file) => file.endsWith('.json'))
        .flatMap(
          (file) =>
            readFileSync(join(demo, file), 'utf8').match(
              /[^"]*\/assets\/demo\/logos\/[\w-]+\.webp/g,
            ) ?? [],
        ),
    );
    expect(logos.size).toBe(8);
    for (const logo of logos)
      expect([logo, existsSync(join(assets, logo))]).toEqual([logo, true]);
  });
});

describe('freshDates', () => {
  const recordedAt = '2026-12-20T12:00:00.000Z';
  const now = Date.parse(recordedAt) + 3 * DAY + 5 * 60 * 60 * 1000;

  it('moves dates by whole days and the pick clock exactly', () => {
    expect(
      freshDates(
        {
          due: '2026-12-21T08:00:00.000Z',
          name: 'Week 5',
          list: [{ at: '2026-12-19T00:00:00.000Z' }],
          skipTime: '2026-12-20T13:00:00.000Z',
        },
        recordedAt,
        now,
      ),
    ).toEqual({
      due: '2026-12-24T08:00:00.000Z',
      name: 'Week 5',
      list: [{ at: '2026-12-22T00:00:00.000Z' }],
      skipTime: '2026-12-23T18:00:00.000Z',
    });
  });

  it('never moves dates back for a slow clock', () => {
    expect(
      freshDates('2026-12-21T08:00:00.000Z', recordedAt, now - 9 * DAY),
    ).toBe('2026-12-21T08:00:00.000Z');
  });
});

describe('filterLog', () => {
  const page = {
    next: null,
    entries: [
      {
        seq: 2,
        summary: 'Locked the roster',
        actorName: 'Casey',
        tags: ['phase'],
      },
      {
        seq: 1,
        summary: 'Approved Sabrina',
        actorName: 'Casey',
        tags: ['sign-ups'],
      },
    ],
  };
  const seqs = (params: { tags?: string; q?: string }) =>
    (filterLog(page, params) as typeof page).entries.map(({ seq }) => seq);

  it('filters by tag and words', () => {
    expect(seqs({})).toEqual([2, 1]);
    expect(seqs({ tags: 'sign-ups' })).toEqual([1]);
    expect(seqs({ q: 'ROSTER' })).toEqual([2]);
    expect(seqs({ q: 'casey', tags: 'phase' })).toEqual([2]);
  });
});

describe('demoLeagueInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  const base = (stage: DemoStageKey) =>
    `${SERVER}/leagues/${DEMO_LEAGUE_SLUG}/tournaments/${stage}`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([demoLeagueInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function read(url: string, params: Record<string, string> = {}) {
    const result: { body?: unknown; status?: number; message?: string } = {};
    http.get(url, { params }).subscribe({
      next: (body) => (result.body = body),
      error: (error) => {
        result.status = error.status;
        result.message = error.error.error.message;
      },
    });
    return result;
  }

  it('answers from the stage file, once per stage', fakeAsync(() => {
    const first = read(`${base('draft')}/info`);
    backend
      .expectOne('/assets/demo/league/draft.json')
      .flush(recorded('league/draft'));
    tick();
    expect(first.body).toMatchObject({ name: 'Draft' });
    const second = read(`${base('draft')}/schedule`, {
      teamSlug: 'dallas-starmies',
    });
    tick();
    expect(second.body).toBeDefined();
  }));

  it('puts the season name back on a shared breakdown', fakeAsync(() => {
    const result = read(`${base('playoffs')}/matchups/week-5-4/analysis`);
    backend
      .expectOne('/assets/demo/league/playoffs.json')
      .flush(recorded('league/playoffs'));
    backend
      .expectOne('/assets/demo/analysis/week-5-4.json')
      .flush(recorded('analysis/week-5-4'));
    tick();
    expect(result.body).toMatchObject({ details: { leagueName: 'Playoffs' } });
  }));

  it('says when something was not recorded', fakeAsync(() => {
    const result = read(`${base('draft')}/matchups/final`);
    backend
      .expectOne('/assets/demo/league/draft.json')
      .flush(recorded('league/draft'));
    tick();
    expect(result.status).toBe(404);
  }));

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('refuses a %s', (method) => {
    let message = '';
    http.request(method, `${base('draft')}/trades`, { body: {} }).subscribe({
      error: (error) => (message = error.error.error.message),
    });
    expect(message).toBe("This is a demo, so changes aren't saved.");
  });

  it('never touches another league', () => {
    for (const url of [
      `${SERVER}/leagues/pdbl/tournaments/draft/info`,
      `${SERVER}/leagues/${DEMO_LEAGUE_SLUG}-two`,
      `${SERVER}/users/me`,
    ]) {
      read(url);
      backend.expectOne(url).flush({});
    }
  });

  it('asks the real planner without naming the demo league', () => {
    read(`${SERVER}/planner`, {
      team: 'pikachu',
      league: DEMO_LEAGUE_SLUG,
      tournament: 'draft',
    });
    backend.expectOne(`${SERVER}/planner?team=pikachu`).flush({});
  });
});
