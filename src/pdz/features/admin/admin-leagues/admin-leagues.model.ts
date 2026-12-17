import { AdminStat } from '../charts/admin-stats.component';
import { BreakdownRow } from '../charts/breakdown.component';
import {
  AdminTournamentRow,
  Attention,
  FunnelStep,
  LeagueOverview,
  PeriodCount,
} from '../admin.service';

export type TournamentFilter = 'attention' | 'active' | 'completed' | 'all';

export type TournamentSort =
  | 'tournament'
  | 'host'
  | 'phase'
  | 'teams'
  | 'matches'
  | 'activity';

export const FUNNEL_LABELS: Record<FunnelStep, string> = {
  created: 'Created',
  signups: 'Opened Sign-Ups',
  drafted: 'Started a Draft',
  played: 'Played a Match',
  completed: 'Completed',
};

const PHASE_ORDER = [
  'setup',
  'signups',
  'roster-locked',
  'drafting',
  'matches',
  'completed',
];

const DAY_MS = 24 * 60 * 60 * 1000;

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function attentionText({ key, days, count }: Attention): string {
  const span = plural(days, 'day');
  switch (key) {
    case 'draft-stuck':
      return `No pick in ${span}`;
    case 'applicants-waiting':
      return `${plural(count ?? 0, 'sign-up')} waiting, oldest ${span}`;
    case 'season-stalled':
      return `${plural(count ?? 0, 'late match', 'late matches')}, no result in ${span}`;
    case 'not-closed':
      return `Every match played, still open after ${span}`;
    case 'setup-idle':
      return `Setup untouched for ${span}`;
    case 'quiet':
      return `No activity in ${span}`;
  }
}

export function activityText(at: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(at).getTime()) / DAY_MS);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export function recentStats({ period }: LeagueOverview): AdminStat[] {
  const recent = (label: string, { current, previous }: PeriodCount) => ({
    label,
    value: current,
    hint: `${previous} before that`,
  });
  return [
    recent('Matches Played', period.matches),
    recent('Draft Picks', period.picks),
    recent('Sign-Ups', period.signUps),
    recent('New Tournaments', period.tournaments),
    recent('New Leagues', period.leagues),
  ];
}

export function overviewStats({ summary }: LeagueOverview): AdminStat[] {
  const placed = summary.teams + summary.droppedTeams;
  return [
    {
      label: 'Active Tournaments',
      value: summary.activeTournaments,
      hint: `${summary.tournaments} all time`,
    },
    {
      label: 'Active Coaches',
      value: summary.activeCoaches,
      hint: 'On a team now',
    },
    {
      label: 'Active Hosts',
      value: summary.activeHosts,
      hint: `${summary.hosts} all time`,
    },
    {
      label: 'Returning Hosts',
      value: summary.returningHosts,
      hint: 'Ran two or more',
    },
    {
      label: 'Leagues',
      value: summary.leagues,
      hint: `${summary.emptyLeagues} still empty`,
    },
    {
      label: 'Dropped Teams',
      value: summary.droppedTeams,
      hint: `${percent(summary.droppedTeams, placed)}% of teams`,
    },
  ];
}

export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

export function funnelRows({ funnel }: LeagueOverview): BreakdownRow[] {
  const created = funnel[0]?.reached ?? 0;
  return funnel.map(({ step, reached, quiet }) => ({
    label: FUNNEL_LABELS[step],
    count: reached,
    share: percent(reached, created),
    note: quiet > 0 ? `${quiet} stopped here` : null,
  }));
}

export function filterTournaments(
  rows: readonly AdminTournamentRow[],
  filter: TournamentFilter,
  query: string,
): AdminTournamentRow[] {
  const text = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === 'attention' && row.attention.length === 0) return false;
    if (filter === 'active' && !row.active) return false;
    if (filter === 'completed' && !row.completed) return false;
    return (
      !text ||
      [row.name, row.league.name, row.league.owner.name].some((value) =>
        value.toLowerCase().includes(text),
      )
    );
  });
}

function compare(
  a: AdminTournamentRow,
  b: AdminTournamentRow,
  by: TournamentSort,
): number {
  switch (by) {
    case 'tournament':
      return (
        a.league.name.localeCompare(b.league.name) ||
        a.name.localeCompare(b.name, undefined, { numeric: true })
      );
    case 'host':
      return a.league.owner.name.localeCompare(b.league.owner.name);
    case 'phase':
      return PHASE_ORDER.indexOf(a.phase) - PHASE_ORDER.indexOf(b.phase);
    case 'teams':
      return a.teams - b.teams;
    case 'matches':
      return (
        percent(a.playedMatches, a.matches) -
          percent(b.playedMatches, b.matches) || a.matches - b.matches
      );
    case 'activity':
      return a.lastActivityAt.localeCompare(b.lastActivityAt);
  }
}

export function sortTournaments(
  rows: readonly AdminTournamentRow[],
  by: TournamentSort,
  direction: 'asc' | 'desc',
): AdminTournamentRow[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...rows].sort(
    (a, b) =>
      sign * compare(a, b, by) ||
      b.lastActivityAt.localeCompare(a.lastActivityAt),
  );
}
