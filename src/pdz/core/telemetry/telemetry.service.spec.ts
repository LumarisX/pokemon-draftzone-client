import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '@pdz/core/services/auth0.service';
import { RoleService } from '@pdz/core/services/role.service';
import { BehaviorSubject, NEVER, Observable, of } from 'rxjs';
import {
  readCrash,
  redirectPattern,
  stackFrames,
  visitSource,
} from './telemetry.model';
import { TELEMETRY_ENABLED, TelemetryService } from './telemetry.service';

@Component({ template: '' })
class BlankComponent {}

const routes = [
  { path: '', component: BlankComponent },
  { path: 'planner', component: BlankComponent },
  { path: 'admin/users', component: BlankComponent },
  {
    path: 'leagues',
    children: [
      { path: 'demo-league', component: BlankComponent },
      { path: ':leagueSlug', component: BlankComponent },
      { path: ':leagueSlug/admins', redirectTo: ':leagueSlug/organizers' },
      { path: ':leagueSlug/organizers', component: BlankComponent },
    ],
  },
  { path: '**', component: BlankComponent },
];

type Sent = {
  version: string;
  signedIn: boolean;
  counts: { kind: string; name?: string; count?: number }[];
  crashes: { message: string; page: string; stack: string[] }[];
};

describe('TelemetryService', () => {
  let request: jest.Mock;
  const original = globalThis.fetch;

  function setup({
    enabled = true,
    signedIn$ = of(false) as Observable<boolean>,
    isAdmin$ = of(false) as Observable<boolean>,
  } = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: TELEMETRY_ENABLED, useValue: enabled },
        { provide: AuthService, useValue: { isAuthenticated$: signedIn$ } },
        { provide: RoleService, useValue: { isAdmin$ } },
      ],
    });
    const telemetry = TestBed.inject(TelemetryService);
    telemetry.init();
    return { telemetry, router: TestBed.inject(Router) };
  }

  const sent = (): Sent[] =>
    request.mock.calls.map(([, init]) => JSON.parse(init.body));
  const named = (kind: string) =>
    sent()
      .flatMap(({ counts }) => counts)
      .filter((count) => count.kind === kind);

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] });
    request = jest.fn().mockResolvedValue({ ok: true });
    globalThis.fetch = request as never;
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = original;
  });

  it('sends route patterns, never addresses, and no credentials', async () => {
    const { telemetry, router } = setup();
    await router.navigateByUrl('/leagues/kanto-cup?token=secret');
    await telemetry.send();

    const [url, init] = request.mock.calls[0];
    expect(url).toMatch(/\/telemetry$/);
    expect(init.credentials).toBe('omit');
    expect(Object.keys(init.headers)).toEqual(['Content-Type']);
    expect(init.body).not.toContain('kanto');
    expect(init.body).not.toContain('secret');
    expect(named('page')).toEqual([
      { kind: 'page', name: 'leagues/:leagueSlug', count: 1 },
    ]);
    expect(named('load')).toHaveLength(1);
  });

  it('counts another league as a new open, but not a query change', async () => {
    const { telemetry, router } = setup();
    await router.navigateByUrl('/leagues/kanto');
    await router.navigateByUrl('/leagues/kanto?view=all');
    await router.navigateByUrl('/leagues/johto');
    await telemetry.send();
    expect(named('page')[0].count).toBe(2);
  });

  it('counts an old address without naming the league', async () => {
    const { telemetry, router } = setup();
    await router.navigateByUrl('/leagues/kanto/admins');
    await telemetry.send();
    expect(named('redirect')).toEqual([
      { kind: 'redirect', name: 'leagues/:id/admins', count: 1 },
    ]);
  });

  it('counts a missing page and skips admin pages', async () => {
    const { telemetry, router } = setup();
    await router.navigateByUrl('/admin/users');
    await router.navigateByUrl('/nope');
    await telemetry.send();
    expect(named('page')).toEqual([]);
    expect(named('not-found')).toEqual([
      { kind: 'not-found', name: 'inside', count: 1 },
    ]);
  });

  it('counts the demo once and nothing done inside it', async () => {
    const { telemetry, router } = setup();
    jest
      .spyOn(router, 'url', 'get')
      .mockReturnValue('/demo/leagues');
    (
      telemetry as unknown as {
        landOn(event: object, router: Router): void;
      }
    ).landOn(
      { url: '/demo/leagues', urlAfterRedirects: '/demo/leagues' },
      router,
    );
    telemetry.action('replay-analyzed');
    telemetry.signInPressed();
    jest.restoreAllMocks();
    await router.navigateByUrl('/planner');
    await telemetry.send();
    expect(named('action').map(({ name }) => name)).toEqual([
      'demo-opened',
      'demo-sign-in',
    ]);
    expect(named('page').map(({ name }) => name)).toEqual(['planner']);
  });

  it('never sends for an admin, and waits until it knows', async () => {
    const isAdmin$ = new BehaviorSubject(true);
    const { telemetry, router } = setup({ signedIn$: of(true), isAdmin$ });
    await router.navigateByUrl('/planner');
    await telemetry.send();
    expect(request).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const waiting = setup({ signedIn$: NEVER });
    await waiting.router.navigateByUrl('/planner');
    await waiting.telemetry.send();
    expect(request).not.toHaveBeenCalled();
  });

  it('does nothing when it is off', async () => {
    const { telemetry, router } = setup({ enabled: false });
    await router.navigateByUrl('/planner');
    telemetry.action('sign-in');
    telemetry.crash(new Error('x'));
    await telemetry.send();
    expect(request).not.toHaveBeenCalled();
  });

  it('reports a crash once, and at most ten per load', async () => {
    const { telemetry, router } = setup();
    await router.navigateByUrl('/planner');
    const stack = 'at a (https://x/chunk-AB.js:1:20)';
    const same = Object.assign(new TypeError('boom'), { stack });
    telemetry.crash(same);
    telemetry.crash(same);
    for (let i = 0; i < 20; i++)
      telemetry.crash(Object.assign(new Error(`e${i}`), { stack }));
    await telemetry.send();
    expect(sent()[0].crashes).toHaveLength(10);
    expect(sent()[0].crashes[0]).toMatchObject({
      message: 'boom',
      page: 'planner',
    });
  });

  it('drops counts when sending fails, but keeps failed requests to us', async () => {
    const { telemetry, router } = setup();
    await router.navigateByUrl('/planner');
    telemetry.requestFailed(0);
    telemetry.requestFailed(500);
    request.mockRejectedValueOnce(new Error('offline'));
    await telemetry.send();
    await telemetry.send();
    expect(sent()[1].counts).toEqual([{ kind: 'unreachable', count: 1 }]);
  });
});

describe('telemetry model', () => {
  it('ignores failed requests, extensions, noise and expired sign-ins', () => {
    const extension = new Error('x');
    extension.stack = 'at chrome-extension://abc/content.js:1:1';
    for (const thrown of [
      new HttpErrorResponse({ status: 500 }),
      { rejection: new HttpErrorResponse({ status: 0 }) },
      extension,
      new Error('ResizeObserver loop completed with undelivered notifications.'),
      'Script error.',
      Object.assign(new Error('Login required'), { error: 'login_required' }),
    ])
      expect(readCrash(thrown, 'planner')).toBeNull();
  });

  it.each([
    'TypeError: x\n    at <anonymous>:1:20\n    at https://x/:3:14',
    'inject@https://x/leagues:1:20',
  ])('ignores a crash that never touched our code: %s', (stack) =>
    expect(
      readCrash(Object.assign(new TypeError('x'), { stack }), '/'),
    ).toBeNull(),
  );

  it.each(['', 'TypeError: x'])(
    'keeps a crash that does not say where it happened: "%s"',
    (stack) =>
      expect(
        readCrash(Object.assign(new TypeError('x'), { stack }), '/'),
      ).toMatchObject({ message: 'x', stack: [] }),
  );

  it('knows a page chunk that a deploy removed', () => {
    expect(
      readCrash(
        new TypeError(
          'Failed to fetch dynamically imported module: https://x/chunk-A.js',
        ),
        'planner',
      ),
    ).toBe('stale');
  });

  it('hides values but keeps the property a crash was reading', () => {
    const crash = readCrash(
      new Error('No "Red Rockets" at https://x/leagues/kanto'),
      'planner',
    );
    expect(crash).toMatchObject({ message: 'No [text] at [address]' });
    const reading = "Cannot read properties of undefined (reading 'name')";
    expect(readCrash(new TypeError(reading), 'planner')).toMatchObject({
      message: reading,
    });
  });

  it('keeps only code positions from Chrome and Safari stacks', () => {
    expect(
      stackFrames(
        'Error: secret\n at a (https://x/chunk-AB.js:1:20)\nb@https://x/main-C.js:3:4',
      ),
    ).toEqual(['chunk-AB.js:1:20', 'main-C.js:3:4']);
  });

  it('hides unknown parts of an old address', () => {
    expect(
      redirectPattern(
        '/leagues/kanto/tournaments/s3/drafts/main/teams?x=1',
        'leagues/:leagueSlug/tournaments/:tournamentSlug/teams',
      ),
    ).toBe('leagues/:id/tournaments/:id/drafts/:id/teams');
  });

  it.each([
    ['', 'direct'],
    ['https://discord.com/channels/1', 'discord'],
    ['https://www.google.com/', 'search'],
    ['https://example.com/', 'other'],
    ['https://login.pokemondraftzone.com/', null],
  ])('reads %s as %s', (referrer, source) =>
    expect(visitSource(referrer, 'pokemondraftzone.com')).toBe(source),
  );
});
