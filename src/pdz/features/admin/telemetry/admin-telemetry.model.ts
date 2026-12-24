import { AdminStat } from '../charts/admin-stats.component';
import { BreakdownRow } from '../charts/breakdown.component';
import {
  HealthReport,
  NamedCount,
  Problem,
  ProblemSource,
  ReportDays,
  UsageReport,
} from './admin-telemetry.service';

export const DAY_OPTIONS: { value: ReportDays; label: string }[] = [
  { value: 7, label: '7D' },
  { value: 30, label: '30D' },
  { value: 90, label: '90D' },
  { value: 365, label: '1Y' },
];

export const SOURCE_LABELS: Record<ProblemSource, string> = {
  server: 'Server',
  job: 'Background job',
  discord: 'Discord post',
  browser: 'Browser',
};

const ACTION_LABELS: Record<string, string> = {
  'support-shown-tournament': 'Support card shown on a tournament',
  'support-shown-final-results': 'Support card shown on Final Results',
  'support-shown-draft': 'Support card shown on an external draft',
  'support-clicked': 'Support card clicked',
  'support-later': 'Ask Me Later pressed',
  'support-fourthwall': 'Fourthwall opened',
  'support-shop': 'Shop opened',
  'support-coffee': 'Buy Me a Coffee opened',
  'support-venmo': 'Venmo opened',
  'sign-in': 'Sign In pressed',
  'sign-up-sent': 'League sign-up sent',
  'demo-opened': 'Demo league opened',
  'demo-sign-in': 'Sign In pressed in the demo',
  'replay-analyzed': 'Replay analyzed',
  'pokemon-searched': 'Pokémon search used',
};

const VISIT_LABELS: Record<string, string> = {
  discord: 'Discord',
  search: 'Search',
  other: 'Another site',
  direct: 'Direct',
};

const NOT_FOUND_LABELS: Record<string, string> = {
  inside: 'From a link on our site',
  outside: 'From outside',
};

const TOURNAMENT_PREFIX = 'leagues/:leagueSlug/tournaments/:tournamentSlug';

function words(path: string): string {
  return path
    .split('/')
    .filter((part) => part && !part.startsWith(':'))
    .map((part) =>
      part.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()),
    )
    .join(' / ');
}

export function pageLabel(pattern: string): string {
  if (pattern === '/') return 'Homepage';
  if (pattern === 'start') return 'Before the page opened';
  if (pattern === 'unknown') return 'Unknown page';
  const single = pattern.split('/').at(-1)?.startsWith(':');
  if (pattern === TOURNAMENT_PREFIX) return 'Tournament';
  if (pattern.startsWith(`${TOURNAMENT_PREFIX}/`))
    return `Tournament / ${words(pattern.slice(TOURNAMENT_PREFIX.length + 1))}${single ? ' (one)' : ''}`;
  return `${words(pattern)}${single ? ' (one)' : ''}`;
}

export function percent(part: number, whole: number): number {
  return whole ? Math.round((part / whole) * 100) : 0;
}

export function changePercent({ count, previous }: NamedCount): number | null {
  return previous ? Math.round(((count - previous) / previous) * 100) : null;
}

export function perThousand(crashes: number, loads: number): string {
  if (!loads) return '—';
  return ((crashes / loads) * 1000).toFixed(1);
}

export function duration(ms: number | null): string {
  if (ms === null) return '—';
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function stackCommand({ lastVersion, stack }: Problem): string {
  return `npm run stack -- ${lastVersion} ${stack.join(' ')}`;
}

export function localHours(
  utcHours: readonly number[],
  offsetMinutes = new Date().getTimezoneOffset(),
): { hour: string; count: number }[] {
  const shift = Math.round(offsetMinutes / 60);
  return Array.from({ length: 24 }, (_, hour) => ({
    hour: `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`,
    count: utcHours[(((hour + shift) % 24) + 24) % 24] ?? 0,
  }));
}

export function healthStats(health: HealthReport): AdminStat[] {
  const hint = `Last ${health.days} days`;
  const crashes = health.versions.reduce((sum, row) => sum + row.crashes, 0);
  return [
    {
      label: 'Open Problems',
      value: health.problems.filter(({ fixed }) => !fixed).length,
      hint: 'Seen in 90 days',
    },
    { label: 'Browser Crashes', value: crashes, hint },
    { label: 'Requests', value: health.requests, hint },
    { label: "Couldn't Reach Us", value: health.unreachable, hint },
    { label: 'Page Needed a Reload', value: health.stale, hint },
  ];
}

export function usageStats(usage: UsageReport): AdminStat[] {
  const { loads } = usage;
  return [
    {
      label: 'Site Loads',
      value: loads.count,
      hint: `${loads.previous.toLocaleString()} the period before`,
    },
    {
      label: 'Page Opens',
      value: usage.pages.reduce((sum, { count }) => sum + count, 0),
      hint: `Last ${usage.days} days`,
    },
    {
      label: 'On a Phone',
      value: loads.phone,
      hint: `${percent(loads.phone, loads.count)}% of loads`,
    },
    {
      label: 'Signed In',
      value: loads.signedIn,
      hint: `${percent(loads.signedIn, loads.count)}% of loads`,
    },
  ];
}

function breakdown(
  rows: readonly NamedCount[],
  label: (name: string) => string,
): BreakdownRow[] {
  return rows
    .filter(({ count }) => count > 0)
    .map(({ name, count, previous }) => ({
      label: label(name),
      count,
      note: previous ? `${previous.toLocaleString()} the period before` : null,
    }));
}

export function actionRows(usage: UsageReport): BreakdownRow[] {
  return breakdown(usage.actions, (name) => ACTION_LABELS[name] ?? name);
}

export function visitRows(usage: UsageReport): BreakdownRow[] {
  return breakdown(usage.sources, (name) => VISIT_LABELS[name] ?? name);
}

export function redirectRows(usage: UsageReport): BreakdownRow[] {
  return breakdown(usage.redirects, (name) => `/${name}`);
}

export function notFoundRows(usage: UsageReport): BreakdownRow[] {
  return breakdown(usage.notFound, (name) => NOT_FOUND_LABELS[name] ?? name);
}
