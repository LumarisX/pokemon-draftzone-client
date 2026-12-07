import {
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
  POWER_RANKINGS_PATH,
  TOURNAMENT_FINAL_RESULTS_PATH,
} from '@pdz/core/route-paths';
import { DraftOptions, Pokemon } from '@pdz/core/utils/pokemon';
import {
  draftLinks,
  EXTERNAL_DRAFTS_AREA,
} from '@pdz/features/drafts/draft-area';

export type DashboardPhase = 'upcoming' | 'drafting' | 'season' | 'completed';

export type ItemTier = 'now' | 'soon' | 'waiting';

export type SetupStepId =
  | 'tier-list'
  | 'open-signups'
  | 'pool'
  | 'unassigned'
  | 'draft-window'
  | 'lock-roster'
  | 'schedule'
  | 'season-start'
  | 'complete';

export type DashboardItemKind =
  | 'pick'
  | 'reportScore'
  | 'approveSignUps'
  | 'reviewScores'
  | 'approveTrades'
  | 'match'
  | 'grade'
  | 'picksUntil'
  | 'setup'
  | 'signUpsClose'
  | 'draftStart'
  | 'draftLive'
  | 'roundDeadline'
  | 'noMatch';

export type ItemOpponent = {
  name: string;
  coach: string | null;
  logo: string | null;
  teamSlug: string | null;
};

export type DashboardItem = {
  kind: DashboardItemKind;
  tier: ItemTier;
  when: string | null;
  exactTime?: boolean;
  count?: number;
  total?: number;
  matchup?: {
    slug: string | null;
    id: string | null;
    round: string;
    opponent: ItemOpponent | null;
  };
  step?: SetupStepId;
  round?: string;
  team?: string;
};

export type DashboardTeam = {
  slug: string | null;
  poolSlug: string | null;
  phase: DashboardPhase;
  name: string;
  logo: string | null;
  pokemon: Pokemon<DraftOptions>[];
  record: { wins: number; draws: number; losses: number } | null;
  form: ('win' | 'loss' | 'draw')[];
  standing: { rank: number; of: number } | null;
  draft: {
    picksMade: number;
    rosterSize: number | null;
    onClock: boolean;
    round: number | null;
    pick: number | null;
  } | null;
};

export type DashboardRow = {
  id: string;
  kind: 'hosted' | 'external';
  roles: { coach: boolean; organizer: boolean };
  phase: DashboardPhase;
  leagueName: string;
  tournamentName: string | null;
  logo: string | null;
  format: string | null;
  ruleset: string | null;
  rosterSize: number | null;
  teams: DashboardTeam[];
  hosted: { leagueSlug: string; tournamentSlug: string } | null;
  external: { slug: string } | null;
  items: DashboardItem[];
};

export type Dashboard = {
  rows: DashboardRow[];
  completedCount: number;
};

export type ItemLink = { route: unknown[]; fragment?: string };

export type ItemView = {
  label: string;
  detail: string | null;
  when: string | null;
  exactTime: boolean;
  action: { label: string; link: ItemLink } | null;
  loud: boolean;
};

export const PHASE_LABEL: Record<DashboardPhase, string> = {
  upcoming: 'Upcoming',
  drafting: 'Drafting',
  season: 'In Season',
  completed: 'Completed',
};

export function tournamentLink(leagueSlug: string, tournamentSlug: string) {
  return ['/', LEAGUE_ZONE_PATH, leagueSlug, 'tournaments', tournamentSlug];
}

export function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function teamLink(row: DashboardRow, team: DashboardTeam): unknown[] {
  if (row.hosted && team.slug)
    return [
      ...tournamentLink(row.hosted.leagueSlug, row.hosted.tournamentSlug),
      'teams',
      team.slug,
    ];
  return draftLinks(row.external?.slug ?? '', EXTERNAL_DRAFTS_AREA).page;
}

export function rowLink(row: DashboardRow): unknown[] {
  if (row.teams.length === 1) return teamLink(row, row.teams[0]);
  if (!row.hosted)
    return draftLinks(row.external?.slug ?? '', EXTERNAL_DRAFTS_AREA).page;
  const base = tournamentLink(row.hosted.leagueSlug, row.hosted.tournamentSlug);
  return row.roles.organizer && !row.teams.length
    ? [...base, LEAGUE_ZONE_MANAGE_PATH]
    : base;
}

export function leagueLine(row: DashboardRow): string {
  return [row.leagueName, row.tournamentName].filter(Boolean).join(' · ');
}

const ORGANIZER_KINDS = new Set<DashboardItemKind>([
  'approveSignUps',
  'reviewScores',
  'approveTrades',
  'setup',
]);

export function itemTeamIndex(item: DashboardItem, row: DashboardRow): number {
  if (ORGANIZER_KINDS.has(item.kind) || !row.teams.length) return -1;
  const index = row.teams.findIndex((team) => !!team.slug && team.slug === item.team);
  return Math.max(index, 0);
}

function itemTeam(item: DashboardItem, row: DashboardRow): DashboardTeam | null {
  const index = itemTeamIndex(item, row);
  return index < 0 ? null : row.teams[index];
}

type Links = {
  base: unknown[] | null;
  manage: (...path: string[]) => ItemLink | null;
  draft: ItemLink | null;
  matchup: (item: DashboardItem) => ItemLink | null;
};

function linksFor(row: DashboardRow, team: DashboardTeam | null): Links {
  if (!row.hosted) {
    const external = draftLinks(row.external?.slug ?? '', EXTERNAL_DRAFTS_AREA);
    return {
      base: null,
      manage: () => null,
      draft: null,
      matchup: (item) =>
        item.matchup?.id ? { route: external.matchup(item.matchup.id) } : null,
    };
  }
  const base = tournamentLink(row.hosted.leagueSlug, row.hosted.tournamentSlug);
  const poolSlug = team?.poolSlug;
  return {
    base,
    manage: (...path) => ({ route: [...base, LEAGUE_ZONE_MANAGE_PATH, ...path] }),
    draft: { route: poolSlug ? [...base, 'pools', poolSlug, 'draft'] : [...base, 'draft'] },
    matchup: (item) =>
      item.matchup?.slug
        ? { route: [...base, 'matchups', item.matchup.slug] }
        : null,
  };
}

const SETUP: Record<
  SetupStepId,
  { label: (count: number) => string; action: string; path: string[]; fragment?: string }
> = {
  'tier-list': {
    label: () => 'Attach a tier list',
    action: 'Choose Tier List',
    path: ['settings'],
    fragment: 'draft',
  },
  'open-signups': { label: () => 'Open sign-ups', action: 'Open Sign-Ups', path: [] },
  'lock-roster': { label: () => 'Lock the roster', action: 'Lock Roster', path: [] },
  pool: {
    label: () => 'Create a draft pool',
    action: 'Create Pool',
    path: ['settings'],
    fragment: 'pools',
  },
  unassigned: {
    label: (count) => `Place ${plural(count, 'team', 'teams')} in a pool`,
    action: 'Assign Teams',
    path: ['settings'],
    fragment: 'pools',
  },
  'draft-window': {
    label: (count) => `Schedule ${plural(count, 'pool', 'pools')}`,
    action: 'Set Draft Window',
    path: ['settings'],
    fragment: 'pools',
  },
  schedule: { label: () => 'Build the schedule', action: 'Open Schedule', path: ['schedule'] },
  'season-start': {
    label: () => 'Set when the season starts',
    action: 'Set Season Start',
    path: ['settings'],
    fragment: 'season',
  },
  complete: {
    label: () => 'Close out the season',
    action: 'Final Results',
    path: [TOURNAMENT_FINAL_RESULTS_PATH],
  },
};

function vs(item: DashboardItem): string {
  const opponent = item.matchup?.opponent?.name;
  return opponent ? `vs ${opponent}` : '';
}

function view(
  item: DashboardItem,
  label: string,
  extra: Partial<Omit<ItemView, 'label' | 'loud'>> = {},
): ItemView {
  return {
    label,
    detail: null,
    when: item.when,
    exactTime: item.exactTime ?? true,
    action: null,
    loud: item.kind === 'pick',
    ...extra,
  };
}

function act(label: string, link: ItemLink | null): ItemView['action'] {
  return link ? { label, link } : null;
}

export function describeItem(item: DashboardItem, row: DashboardRow): ItemView {
  const links = linksFor(row, itemTeam(item, row));
  const count = item.count ?? 0;
  switch (item.kind) {
    case 'pick':
      return view(item, 'Your pick', { action: act('Make Your Pick', links.draft) });
    case 'picksUntil':
      return view(item, count === 1 ? 'You pick next' : `Your pick in ${count}`, {
        action: act('Open Draft', links.draft),
      });
    case 'reportScore':
      return view(item, `Report your score ${vs(item)}`.trim(), {
        detail: item.matchup?.round ?? null,
        when: null,
        action: act('Report Score', links.matchup(item)),
      });
    case 'match':
      return view(item, [item.matchup?.round, vs(item)].filter(Boolean).join(' '), {
        exactTime: !!item.exactTime,
        action: act('Prep Matchup', links.matchup(item)),
      });
    case 'grade':
      return view(item, 'Grade teams for power rankings', {
        detail: `${count} of ${item.total ?? 0} graded`,
        action: act(
          'Grade Teams',
          links.base ? { route: [...links.base, POWER_RANKINGS_PATH] } : null,
        ),
      });
    case 'approveSignUps':
      return view(item, `${plural(count, 'sign-up', 'sign-ups')} to review`, {
        action: act('Review', links.manage('sign-ups')),
      });
    case 'reviewScores':
      return view(item, `${plural(count, 'score', 'scores')} to review`, {
        action: act('Review', links.manage('results')),
      });
    case 'approveTrades':
      return view(item, `${plural(count, 'trade', 'trades')} to approve`, {
        action: act('Review', links.manage('trades')),
      });
    case 'setup': {
      const step = SETUP[item.step ?? 'open-signups'];
      const link = links.manage(...step.path);
      return view(item, step.label(count), {
        action: act(step.action, link && step.fragment ? { ...link, fragment: step.fragment } : link),
      });
    }
    case 'signUpsClose':
      return view(item, 'Sign-ups close');
    case 'draftStart':
      return view(item, item.when ? 'Draft starts' : 'Draft date not set yet');
    case 'draftLive':
      return view(item, 'Draft in progress', { action: act('Open Draft', links.draft) });
    case 'roundDeadline':
      return view(item, item.round ?? 'Next round', { exactTime: false });
    case 'noMatch':
      return view(item, 'No match scheduled');
  }
}
