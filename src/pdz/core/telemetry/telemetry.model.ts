import { ActivatedRouteSnapshot } from '@angular/router';
import { toApiError } from '@pdz/core/services/api-error';

export type TelemetryAction =
  | 'support-shown-tournament'
  | 'support-shown-final-results'
  | 'support-shown-draft'
  | 'support-clicked'
  | 'support-later'
  | 'support-fourthwall'
  | 'support-shop'
  | 'support-coffee'
  | 'support-venmo'
  | 'sign-in'
  | 'sign-up-sent'
  | 'demo-opened'
  | 'demo-sign-in'
  | 'replay-analyzed'
  | 'pokemon-searched';

export type VisitSource = 'discord' | 'search' | 'other' | 'direct';

export interface Crash {
  type: string;
  message: string;
  page: string;
  stack: string[];
}

export const NOT_FOUND_PATTERN = '**';

const KNOWN_WORDS = new Set([
  'admin',
  'admin-invite',
  'admins',
  'chat-reports',
  'dashboard',
  'donate',
  'draft',
  'drafts',
  'external-tournaments',
  'league-list',
  'leagues',
  'manage',
  'organizer-invite',
  'pools',
  'power-rankings',
  'replay-analyzer-v2',
  'schedule',
  'stages',
  'supporters',
  'teams',
  'tier-list',
  'tools',
  'tournaments',
  'trades',
]);

const UNCOUNTED_ROOTS = new Set(['admin', 'debug']);
const SEARCH_HOST =
  /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|startpage|qwant|baidu|yandex)\.|^search\.brave\.com$/;
const DISCORD_HOST = /(^|\.)(discord|discordapp)\.com$/;
const EXTENSION = /(chrome|moz|safari-web|ms-browser)-extension:/;
const NOISE = /ResizeObserver loop|^Script error\.?$/i;
const STALE =
  /dynamically imported module|importing a module script failed|ChunkLoadError/i;
const EXPIRED_SIGN_IN = new Set([
  'login_required',
  'consent_required',
  'missing_refresh_token',
  'invalid_grant',
]);
const FRAME = /([\w.-]+\.js)(?:\?[^:\s]*)?:(\d+):(\d+)/g;
const ANY_FRAME = /^\s*at \S|^[^\n]*@\S*:\d+/m;
const MAX_FRAMES = 12;
const KEEP_QUOTED = /(reading|setting|property|evaluating|calling) $/i;

export function pagePattern(root: ActivatedRouteSnapshot): string {
  const parts: string[] = [];
  for (
    let route: ActivatedRouteSnapshot | null = root;
    route;
    route = route.firstChild
  )
    if (route.routeConfig?.path) parts.push(route.routeConfig.path);
  return parts.join('/') || '/';
}

export function isCountedPage(pattern: string): boolean {
  return !UNCOUNTED_ROOTS.has(pattern.split('/')[0]);
}

export function pathOf(url: string): string {
  return url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
}

export function redirectPattern(from: string, landedOn: string): string {
  const literals = landedOn.split('/').filter((part) => !part.startsWith(':'));
  return (
    pathOf(from)
      .split('/')
      .filter(Boolean)
      .map((part) =>
        KNOWN_WORDS.has(part) || literals.includes(part) ? part : ':id',
      )
      .join('/') || '/'
  );
}

export function visitSource(
  referrer: string,
  ownHost: string,
): VisitSource | null {
  if (!referrer) return 'direct';
  let host: string;
  try {
    host = new URL(referrer).hostname;
  } catch {
    return 'direct';
  }
  const site = ownHost.replace(/^www\./, '');
  if (host === site || host.endsWith(`.${site}`)) return null;
  if (DISCORD_HOST.test(host)) return 'discord';
  return SEARCH_HOST.test(host) ? 'search' : 'other';
}

export function cleanMessage(message: string): string {
  return message
    .slice(0, 1000)
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"`)]+/gi, '[address]')
    .replace(
      /(^|[\s([{=:,])(['"`])(.{1,300}?)\2(?=$|[\s)\]}.,:;])/g,
      (match, before: string, _quote, _value, offset: number, whole: string) =>
        KEEP_QUOTED.test(whole.slice(0, offset) + before)
          ? match
          : `${before}[text]`,
    )
    .slice(0, 300);
}

export function stackFrames(stack: string): string[] {
  return [...stack.matchAll(FRAME)]
    .slice(0, MAX_FRAMES)
    .map(([, file, line, column]) => `${file}:${line}:${column}`);
}

export function readCrash(
  thrown: unknown,
  page: string,
): Crash | 'stale' | null {
  const error = (thrown as { rejection?: unknown } | null)?.rejection ?? thrown;
  if (toApiError(error)) return null;

  const held = error as {
    name?: unknown;
    message?: unknown;
    stack?: unknown;
    error?: unknown;
  } | null;
  if (typeof held?.error === 'string' && EXPIRED_SIGN_IN.has(held.error))
    return null;

  const message =
    typeof error === 'string'
      ? error
      : typeof held?.message === 'string'
        ? held.message
        : '';
  const stack = typeof held?.stack === 'string' ? held.stack : '';
  if (NOISE.test(message) || EXTENSION.test(stack + message)) return null;
  if (held?.name === 'AbortError') return null;
  if (STALE.test(message)) return 'stale';
  const frames = stackFrames(stack);
  if (!frames.length && ANY_FRAME.test(stack)) return null;

  return {
    type:
      typeof held?.name === 'string' && /^\w{1,60}$/.test(held.name)
        ? held.name
        : 'Error',
    message: cleanMessage(message) || 'No message',
    page,
    stack: frames,
  };
}
