import {
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
  POWER_RANKINGS_PATH,
  TOURNAMENT_FINAL_RESULTS_PATH,
} from '@pdz/core/route-paths';
import { DraftOptions, Pokemon } from '@pdz/core/utils/pokemon';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  draftLinks,
  EXTERNAL_DRAFTS_AREA,
} from '@pdz/features/drafts/draft-area';

export type HomePhase = 'upcoming' | 'drafting' | 'season' | 'completed';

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

export type HomeItemKind =
  | 'pick'
  | 'reportScore'
  | 'approveScore'
  | 'answerTrade'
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

export type HomeItem = {
  kind: HomeItemKind;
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

export type HomeTeam = {
  slug: string | null;
  poolSlug: string | null;
  phase: HomePhase;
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

export type HomeRow = {
  id: string;
  kind: 'hosted' | 'external';
  roles: { coach: boolean; organizer: boolean };
  phase: HomePhase;
  leagueName: string;
  tournamentName: string | null;
  logo: string | null;
  format: string | null;
  ruleset: string | null;
  rosterSize: number | null;
  teams: HomeTeam[];
  hosted: { leagueSlug: string; tournamentSlug: string } | null;
  external: { slug: string } | null;
  items: HomeItem[];
};

export type LeaguesHome = {
  rows: HomeRow[];
  leagues: League.DirectoryLeague[];
  completedCount: number;
};

export type ItemLink = { route: unknown[]; fragment?: string };

export type ItemView = {
  lead: string | null;
  label: string;
  detail: string | null;
  when: string | null;
  exactTime: boolean;
  action: { label: string; link: ItemLink } | null;
  loud: boolean;
  opponent: ItemOpponent | null;
  review: ItemReview | null;
};

export type ItemReview = { count: number; noun: string; what: string };

const REVIEW_KINDS = new Set<HomeItemKind>([
  'approveSignUps',
  'reviewScores',
  'approveTrades',
]);

const NOT_HEADLINED = new Set<HomeItemKind>([
  'match',
  'noMatch',
  ...REVIEW_KINDS,
]);

export function headlineIndex(row: HomeRow): number {
  return row.items.findIndex((item) => !NOT_HEADLINED.has(item.kind));
}

export function hasPlayed(
  record: HomeTeam['record'],
): record is NonNullable<HomeTeam['record']> {
  return !!record && record.wins + record.losses + record.draws > 0;
}

export const PHASE_LABEL: Record<HomePhase, string> = {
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

export function teamLink(row: HomeRow, team: HomeTeam): unknown[] {
  if (row.hosted && team.slug)
    return [
      ...tournamentLink(row.hosted.leagueSlug, row.hosted.tournamentSlug),
      'teams',
      team.slug,
    ];
  return draftLinks(row.external?.slug ?? '', EXTERNAL_DRAFTS_AREA).page;
}

export function rowLink(row: HomeRow): unknown[] {
  if (row.teams.length === 1) return teamLink(row, row.teams[0]);
  if (!row.hosted)
    return draftLinks(row.external?.slug ?? '', EXTERNAL_DRAFTS_AREA).page;
  const base = tournamentLink(row.hosted.leagueSlug, row.hosted.tournamentSlug);
  return row.roles.organizer && !row.teams.length
    ? [...base, LEAGUE_ZONE_MANAGE_PATH]
    : base;
}

export function leagueLink(leagueSlug: string): unknown[] {
  return ['/', LEAGUE_ZONE_PATH, leagueSlug];
}

const ORGANIZER_KINDS = new Set<HomeItemKind>([
  'approveSignUps',
  'reviewScores',
  'approveTrades',
  'setup',
]);

export function itemTeamIndex(item: HomeItem, row: HomeRow): number {
  if (ORGANIZER_KINDS.has(item.kind) || !row.teams.length) return -1;
  const index = row.teams.findIndex(
    (team) => !!team.slug && team.slug === item.team,
  );
  return Math.max(index, 0);
}

function itemTeam(item: HomeItem, row: HomeRow): HomeTeam | null {
  const index = itemTeamIndex(item, row);
  return index < 0 ? null : row.teams[index];
}

type Links = {
  base: unknown[] | null;
  manage: (...path: string[]) => ItemLink | null;
  draft: ItemLink | null;
  team: ItemLink | null;
  matchup: (item: HomeItem) => ItemLink | null;
};

function linksFor(row: HomeRow, team: HomeTeam | null): Links {
  if (!row.hosted) {
    const external = draftLinks(row.external?.slug ?? '', EXTERNAL_DRAFTS_AREA);
    return {
      base: null,
      manage: () => null,
      draft: null,
      team: null,
      matchup: (item) =>
        item.matchup?.id ? { route: external.matchup(item.matchup.id) } : null,
    };
  }
  const base = tournamentLink(row.hosted.leagueSlug, row.hosted.tournamentSlug);
  const poolSlug = team?.poolSlug;
  return {
    base,
    manage: (...path) => ({
      route: [...base, LEAGUE_ZONE_MANAGE_PATH, ...path],
    }),
    draft: {
      route: poolSlug
        ? [...base, 'pools', poolSlug, 'draft']
        : [...base, 'draft'],
    },
    team: team?.slug ? { route: teamLink(row, team) } : null,
    matchup: (item) =>
      item.matchup?.slug
        ? { route: [...base, 'matchups', item.matchup.slug] }
        : null,
  };
}

const SETUP: Record<
  SetupStepId,
  {
    label: (count: number) => string;
    action: string;
    path: string[];
    fragment?: string;
  }
> = {
  'tier-list': {
    label: () => 'No tier list yet',
    action: 'Choose Tier List',
    path: ['settings'],
    fragment: 'draft',
  },
  'open-signups': {
    label: () => 'Sign-ups aren’t open yet',
    action: 'Open Sign-Ups',
    path: [],
  },
  'lock-roster': {
    label: () => 'Roster isn’t locked yet',
    action: 'Lock Roster',
    path: [],
  },
  pool: {
    label: () => 'No draft pool yet',
    action: 'Create Pool',
    path: ['settings'],
    fragment: 'pools',
  },
  unassigned: {
    label: (count) => `${plural(count, 'team', 'teams')} without a pool`,
    action: 'Assign Teams',
    path: ['settings'],
    fragment: 'pools',
  },
  'draft-window': {
    label: (count) => `${plural(count, 'pool', 'pools')} without a draft date`,
    action: 'Set Draft Window',
    path: ['settings'],
    fragment: 'pools',
  },
  schedule: {
    label: () => 'No schedule yet',
    action: 'Build Schedule',
    path: ['schedule'],
  },
  'season-start': {
    label: () => 'No season start date',
    action: 'Set Season Start',
    path: ['settings'],
    fragment: 'season',
  },
  complete: {
    label: () => 'Season ready to close',
    action: 'Final Results',
    path: [TOURNAMENT_FINAL_RESULTS_PATH],
  },
};

function vs(item: HomeItem): string {
  const opponent = item.matchup?.opponent?.name;
  return opponent ? `vs ${opponent}` : '';
}

function view(
  item: HomeItem,
  label: string,
  extra: Partial<Omit<ItemView, 'label' | 'loud'>> = {},
): ItemView {
  return {
    lead: null,
    label,
    detail: null,
    when: item.when,
    exactTime: item.exactTime ?? true,
    action: null,
    loud: item.kind === 'pick',
    opponent: null,
    review: null,
    ...extra,
  };
}

function act(label: string, link: ItemLink | null): ItemView['action'] {
  return link ? { label, link } : null;
}

function reviewView(
  item: HomeItem,
  review: ItemReview,
  link: ItemLink | null,
): ItemView {
  return view(item, `${review.count} ${review.what}`, {
    review,
    action: act('Review', link),
  });
}

export function describeItem(item: HomeItem, row: HomeRow): ItemView {
  const links = linksFor(row, itemTeam(item, row));
  const count = item.count ?? 0;
  switch (item.kind) {
    case 'pick':
      return view(item, 'Your pick', {
        action: act('Make Your Pick', links.draft),
      });
    case 'picksUntil':
      return view(
        item,
        count === 1 ? 'You pick next' : `Your pick in ${count}`,
        {
          action: act('Open Draft', links.draft),
        },
      );
    case 'reportScore':
      return view(item, `Report your score ${vs(item)}`.trim(), {
        detail: item.matchup?.round ?? null,
        when: null,
        action: act('Report Score', links.matchup(item)),
      });
    case 'approveScore':
      return view(item, `Check the score ${vs(item)}`.trim(), {
        detail: item.matchup?.round ?? null,
        action: act('Review Score', links.matchup(item)),
      });
    case 'answerTrade':
      return view(
        item,
        count === 1 ? 'A trade offer for you' : `${count} trade offers for you`,
        { action: act('See Offers', links.team) },
      );
    case 'match': {
      const opponent = item.matchup?.opponent ?? null;
      return view(item, vs(item) || (item.matchup?.round ?? 'Next match'), {
        lead: 'Next',
        detail: opponent ? (item.matchup?.round ?? null) : null,
        opponent,
        exactTime: !!item.exactTime,
        action: act('Prep Matchup', links.matchup(item)),
      });
    }
    case 'grade':
      return view(item, 'Grade teams for power rankings', {
        detail: `${count} of ${item.total ?? 0} graded`,
        action: act(
          'Grade Teams',
          links.base ? { route: [...links.base, POWER_RANKINGS_PATH] } : null,
        ),
      });
    case 'approveSignUps':
      return reviewView(
        item,
        {
          count,
          noun: count === 1 ? 'Sign-Up' : 'Sign-Ups',
          what: count === 1 ? 'new sign-up' : 'new sign-ups',
        },
        links.manage('sign-ups'),
      );
    case 'reviewScores':
      return reviewView(
        item,
        {
          count,
          noun: count === 1 ? 'Score' : 'Scores',
          what: count === 1 ? 'score reported' : 'scores reported',
        },
        links.manage('results'),
      );
    case 'approveTrades':
      return reviewView(
        item,
        {
          count,
          noun: count === 1 ? 'Trade' : 'Trades',
          what: count === 1 ? 'trade requested' : 'trades requested',
        },
        links.manage('trades'),
      );
    case 'setup': {
      const step = SETUP[item.step ?? 'open-signups'];
      const link = links.manage(...step.path);
      return view(item, step.label(count), {
        action: act(
          step.action,
          link && step.fragment ? { ...link, fragment: step.fragment } : link,
        ),
      });
    }
    case 'signUpsClose':
      return view(item, 'Sign-ups close');
    case 'draftStart':
      return view(item, item.when ? 'Draft starts' : 'Draft date not set yet');
    case 'draftLive':
      return view(item, 'Draft in progress', {
        action: act('Open Draft', links.draft),
      });
    case 'roundDeadline':
      return view(item, item.round ?? 'Next round', { exactTime: false });
    case 'noMatch':
      return view(item, 'No match scheduled');
  }
}
