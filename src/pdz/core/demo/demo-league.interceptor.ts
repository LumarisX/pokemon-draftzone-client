import {
  HttpClient,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpParams,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@pdz/environments/environment';
import {
  Observable,
  catchError,
  delay,
  forkJoin,
  map,
  of,
  shareReplay,
  switchMap,
  throwError,
} from 'rxjs';
import {
  DEMO_ERROR_CODE,
  DEMO_LEAGUE_SLUG,
  DEMO_TIER_LIST_SLUG,
  DEMO_VIEWS,
  demoViewOf,
  isDemoLeague,
} from './demo-league';
import { DemoFile, filterLog, freshDates } from './demo-responses';

const SERVER = `${environment.tls ? 'https' : 'http'}://${environment.apiUrl}`;
const TIER_LIST = `tier-lists/${DEMO_TIER_LIST_SLUG}`;
const LEAGUE_FILE = 'league';
const FILES = '/assets/demo';

type DemoTarget = { file: string; path: string };

function within(path: string, base: string): string | null {
  if (path === base) return '';
  return path.startsWith(`${base}/`) ? path.slice(base.length + 1) : null;
}

function targetOf(path: string): DemoTarget | null {
  const list = within(path, TIER_LIST);
  if (list !== null)
    return {
      file: `${demoViewOf(DEMO_LEAGUE_SLUG)!.files}/${LEAGUE_FILE}`,
      path: list ? `tier-list/${list}` : 'tier-list',
    };
  for (const { slug, files } of DEMO_VIEWS) {
    const league = within(path, `leagues/${slug}`);
    if (league === null) continue;
    const [area, stage, ...page] = league.split('/');
    return area === 'tournaments' && stage
      ? { file: `${files}/${stage}`, path: page.join('/') }
      : { file: `${files}/${LEAGUE_FILE}`, path: league };
  }
  return null;
}

function withQuery(path: string, params: HttpParams): string {
  const query = params
    .keys()
    .sort()
    .map((key) => `${key}=${params.get(key)}`)
    .join('&');
  return query ? `${path}?${query}` : path;
}

function refuse(url: string, status: number, message: string) {
  return throwError(
    () =>
      new HttpErrorResponse({
        url,
        status,
        error: { error: { code: DEMO_ERROR_CODE, message } },
      }),
  );
}

@Injectable({ providedIn: 'root' })
export class DemoLeagueFiles {
  private readonly http = inject(HttpClient);
  private readonly loaded = new Map<string, Observable<unknown>>();

  answer(target: DemoTarget, params: HttpParams): Observable<unknown> {
    return this.load<DemoFile>(target.file).pipe(
      switchMap((file) => {
        const isLog = target.path === 'log';
        const key = isLog ? 'log' : withQuery(target.path, params);
        const shared = file.files?.[key];
        const body = shared
          ? this.shared(shared, file)
          : of(file.responses[key]);
        return body.pipe(
          map((found) => {
            const fresh = freshDates(found, file.recordedAt, Date.now());
            return isLog && found
              ? filterLog(fresh, {
                  tags: params.get('tags'),
                  q: params.get('q'),
                })
              : fresh;
          }),
        );
      }),
    );
  }

  private shared(name: string, file: DemoFile): Observable<unknown> {
    return forkJoin([
      this.load<{ details?: Record<string, unknown> }>(name),
      of(file.responses['info'] as { name: string }),
    ]).pipe(
      map(([body, info]) =>
        body.details
          ? { ...body, details: { ...body.details, leagueName: info.name } }
          : body,
      ),
    );
  }

  private load<T>(name: string): Observable<T> {
    const known = this.loaded.get(name);
    if (known) return known as Observable<T>;
    const request = this.http.get<T>(`${FILES}/${name}.json`).pipe(
      catchError((error) => {
        this.loaded.delete(name);
        return throwError(() => error);
      }),
      shareReplay(1),
    );
    this.loaded.set(name, request);
    return request;
  }
}

function plannerRequest(req: HttpRequest<unknown>): HttpRequest<unknown> {
  return req.clone({
    params: req.params.delete('league').delete('tournament'),
  });
}

export const demoLeagueInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(`${SERVER}/`)) return next(req);
  const path = req.url.slice(SERVER.length + 1);

  if (path === 'planner' && isDemoLeague(req.params.get('league')))
    return next(plannerRequest(req));

  const target = targetOf(path);
  if (!target) return next(req);
  if (req.method !== 'GET')
    return refuse(req.url, 403, "This is a demo, so changes aren't saved.");

  return inject(DemoLeagueFiles)
    .answer(target, req.params)
    .pipe(
      delay(0),
      switchMap((body) =>
        body === undefined
          ? refuse(req.url, 404, "This page isn't part of the demo.")
          : of(new HttpResponse({ status: 200, url: req.url, body })),
      ),
    );
};
