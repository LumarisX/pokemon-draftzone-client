import { inject, Injectable, InjectionToken, Injector, NgZone } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { parseDemoUrl } from '@pdz/core/demo/demo-league';
import { AuthService } from '@pdz/core/services/auth0.service';
import { RoleService } from '@pdz/core/services/role.service';
import { filter, map, of, switchMap } from 'rxjs';
import {
  Crash,
  isCountedPage,
  NOT_FOUND_PATTERN,
  pagePattern,
  pathOf,
  readCrash,
  redirectPattern,
  TelemetryAction,
  visitSource,
} from './telemetry.model';
import {
  sendTelemetry,
  telemetryAllowed,
  TelemetryCount,
} from './telemetry-sender';

export const TELEMETRY_ENABLED = new InjectionToken<boolean>(
  'TELEMETRY_ENABLED',
  { providedIn: 'root', factory: telemetryAllowed },
);

type Audience = 'unknown' | 'admin' | 'in' | 'out';

const SEND_INTERVAL_MS = 30_000;
const MAX_CRASHES = 10;
const MAX_NAMES = 60;

@Injectable({ providedIn: 'root' })
export class TelemetryService {
  private readonly enabled = inject(TELEMETRY_ENABLED);
  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);

  private started = false;
  private audience: Audience = 'unknown';
  private counts = new Map<string, TelemetryCount>();
  private times: TelemetryCount[] = [];
  private crashes: Crash[] = [];
  private crashesLeft = MAX_CRASHES;
  private seenErrors = new WeakSet<object>();

  private inDemo = false;
  private demoCounted = false;
  private path: string | null = null;
  private page: string | null = null;
  private place = 'start';
  private landing: string | null = null;
  private landed = false;
  private largestPaint = 0;
  private paintTaken = false;
  private slowestTap = 0;

  init(): void {
    if (!this.enabled || this.started) return;
    this.started = true;
    this.zone.runOutsideAngular(() => {
      this.add('load');
      this.countSource();
      this.watchSpeed();
      this.watchNavigation();
      window.addEventListener('error', (event) =>
        this.crash(event.error ?? event.message),
      );
      window.addEventListener('unhandledrejection', (event) =>
        this.crash(event.reason),
      );
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.leave();
      });
      window.addEventListener('pagehide', () => this.leave());
      setInterval(() => void this.send(), SEND_INTERVAL_MS);
    });
  }

  action(name: TelemetryAction): void {
    if (this.started && !this.inDemo) this.add('action', name);
  }

  signInPressed(): void {
    if (this.started) this.add('action', this.inDemo ? 'demo-sign-in' : 'sign-in');
  }

  requestFailed(status: number): void {
    if (this.started && status === 0 && navigator.onLine)
      this.add('unreachable');
  }

  crash(error: unknown): void {
    if (!this.started || this.crashesLeft <= 0) return;
    if (error && typeof error === 'object') {
      if (this.seenErrors.has(error)) return;
      this.seenErrors.add(error);
    }
    const crash = readCrash(error, this.place);
    if (!crash) return;
    this.crashesLeft -= 1;
    if (crash === 'stale') this.add('stale');
    else this.crashes.push(crash);
  }

  async send(): Promise<void> {
    if (this.audience === 'unknown') return;
    const counts = [...this.counts.values(), ...this.times];
    const crashes = this.crashes;
    this.counts = new Map();
    this.times = [];
    this.crashes = [];
    if (this.audience === 'admin' || (!counts.length && !crashes.length))
      return;

    const sent = await sendTelemetry({
      signedIn: this.audience === 'in',
      counts,
      crashes,
    });
    const missed = counts.find(({ kind }) => kind === 'unreachable');
    if (!sent && missed) this.add('unreachable', undefined, missed.count);
  }

  private add(kind: string, name?: string, count = 1): void {
    const key = `${kind} ${name ?? ''}`;
    const held = this.counts.get(key);
    if (held) held.count = (held.count ?? 0) + count;
    else if (this.counts.size < MAX_NAMES)
      this.counts.set(key, { kind, ...(name ? { name } : {}), count });
  }

  private countSource(): void {
    const [navigation] = (performance.getEntriesByType?.('navigation') ??
      []) as PerformanceNavigationTiming[];
    if (navigation && navigation.type !== 'navigate') return;
    const source = visitSource(document.referrer, window.location.hostname);
    if (source) this.add('source', source);
  }

  private watchNavigation(): void {
    const router = this.injector.get(Router);
    router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.landOn(event, router);
        if (this.landed) return;
        this.landed = true;
        this.landing = this.page;
        this.watchAudience();
      });
  }

  private landOn(event: NavigationEnd, router: Router): void {
    const path = pathOf(event.urlAfterRedirects);
    if (path === this.path) return;
    const arrivedInside = this.path !== null;
    this.path = path;
    this.takeSpeed();

    const pattern = pagePattern(router.routerState.snapshot.root);
    this.place = pattern;
    this.inDemo = !!parseDemoUrl(event.urlAfterRedirects);
    this.page =
      this.inDemo || !isCountedPage(pattern) || pattern === NOT_FOUND_PATTERN
        ? null
        : pattern;

    if (this.inDemo) {
      if (!this.demoCounted) this.add('action', 'demo-opened');
      this.demoCounted = true;
      return;
    }
    if (pattern === NOT_FOUND_PATTERN) {
      const linkedFromHere =
        arrivedInside ||
        visitSource(document.referrer, window.location.hostname) === null;
      this.add('not-found', linkedFromHere ? 'inside' : 'outside');
      return;
    }
    if (pathOf(event.url) !== path)
      this.add('redirect', redirectPattern(event.url, pattern));
    if (this.page) this.add('page', this.page);
  }

  private watchAudience(): void {
    const roles = this.injector.get(RoleService);
    this.injector
      .get(AuthService)
      .isAuthenticated$.pipe(
        switchMap((signedIn) =>
          signedIn
            ? roles.isAdmin$.pipe(
                map((admin): Audience => (admin ? 'admin' : 'in')),
              )
            : of<Audience>('out'),
        ),
      )
      .subscribe((audience) => (this.audience = audience));
  }

  private watchSpeed(): void {
    if (
      typeof PerformanceObserver === 'undefined' ||
      document.visibilityState === 'hidden'
    ) {
      this.paintTaken = true;
      return;
    }
    const types = PerformanceObserver.supportedEntryTypes ?? [];
    if (types.includes('largest-contentful-paint'))
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          this.largestPaint = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    if (types.includes('event'))
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if ((entry as unknown as { interactionId?: number }).interactionId)
            this.slowestTap = Math.max(this.slowestTap, entry.duration);
      }).observe({
        type: 'event',
        durationThreshold: 16,
      } as PerformanceObserverInit);
  }

  private takeSpeed(): void {
    if (this.landed && !this.paintTaken) {
      this.paintTaken = true;
      if (this.landing && this.largestPaint)
        this.addTime('page-load', this.landing, this.largestPaint);
    }
    if (this.page && this.slowestTap)
      this.addTime('tap', this.page, this.slowestTap);
    this.slowestTap = 0;
  }

  private addTime(kind: string, name: string, ms: number): void {
    if (this.times.length < 20)
      this.times.push({ kind, name, ms: Math.round(ms) });
  }

  private leave(): void {
    this.takeSpeed();
    void this.send();
  }
}
