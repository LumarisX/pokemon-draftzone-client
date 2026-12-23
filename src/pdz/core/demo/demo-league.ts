import {
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';

export const DEMO_PATH = 'demo';
export const DEMO_LEAGUE_SLUG = 'demo-league';
export const DEMO_ORGANIZER_SLUG = 'demo-organizer';
export const DEMO_TIER_LIST_SLUG = 'demo-tier-list';
export const DEMO_ERROR_CODE = 'DEMO';

export type DemoViewKey = 'coach' | 'organizer';

export type DemoView = {
  key: DemoViewKey;
  name: string;
  path: string;
  slug: string;
  files: string;
};

export type DemoStageKey =
  'sign-ups' | 'draft' | 'mid-season' | 'playoffs' | 'finished';

export type DemoStage = {
  key: DemoStageKey;
  name: string;
  home: Record<DemoViewKey, string>;
};

export type DemoPlace = {
  view: DemoViewKey;
  stage: DemoStage | null;
  page: string;
};

export const DEMO_VIEWS: readonly DemoView[] = [
  {
    key: 'coach',
    name: 'Coach',
    path: LEAGUE_ZONE_PATH,
    slug: DEMO_LEAGUE_SLUG,
    files: 'league',
  },
  {
    key: 'organizer',
    name: 'Organizer',
    path: 'organizer',
    slug: DEMO_ORGANIZER_SLUG,
    files: 'organizer',
  },
];

export const DEMO_STAGES: readonly DemoStage[] = [
  {
    key: 'sign-ups',
    name: 'Sign-Ups',
    home: { coach: '', organizer: LEAGUE_ZONE_MANAGE_PATH },
  },
  {
    key: 'draft',
    name: 'Draft',
    home: { coach: 'pools/main/draft', organizer: 'manage/pools/main/draft' },
  },
  {
    key: 'mid-season',
    name: 'Mid-Season',
    home: { coach: 'matchups/week-5-4', organizer: 'manage/results' },
  },
  {
    key: 'playoffs',
    name: 'Playoffs',
    home: { coach: 'schedule', organizer: 'manage/schedule' },
  },
  {
    key: 'finished',
    name: 'Finished',
    home: { coach: 'standings', organizer: 'manage/final-results' },
  },
];

export const DEMO_EARLY_TEAMS: readonly string[] = [
  'indiana-poisons',
  'cinnabar-reds',
  'dallas-starmies',
  'arizona-lycanrocs',
  'minnesota-vileplume',
];

const SEASON_PAGES = ['standings', 'schedule', 'trades', 'power-rankings'];
const MANAGE_PAGE_FROM: Record<string, number> = {
  schedule: 2,
  results: 2,
  trades: 2,
  'final-results': 3,
};
const PLAYOFF_MATCHUPS = /^(semifinal-\d|final)$/;

export function demoViewOf(
  slug: string | null | undefined,
): DemoView | undefined {
  return DEMO_VIEWS.find((view) => view.slug === slug);
}

export function isDemoLeague(slug: string | null | undefined): boolean {
  return !!demoViewOf(slug);
}

export function stageHasPage(
  stage: DemoStageKey,
  page: string,
  view: DemoViewKey = 'coach',
): boolean {
  const order = DEMO_STAGES.findIndex(({ key }) => key === stage);
  const [section, item] = page.split('/');
  if (section === LEAGUE_ZONE_MANAGE_PATH)
    return view === 'organizer' && order >= (MANAGE_PAGE_FROM[item] ?? 0);
  if (section === 'matchups')
    return order >= (PLAYOFF_MATCHUPS.test(item ?? '') ? 3 : 2);
  if (SEASON_PAGES.includes(section)) return order >= 2;
  if (section === 'pools') return order >= 1;
  if (section === 'teams' && item)
    return order >= 1 || DEMO_EARLY_TEAMS.includes(item);
  return true;
}

export function parseDemoUrl(url: string): DemoPlace | null {
  const [root, area = LEAGUE_ZONE_PATH, stageKey, ...page] = url
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean);
  const view = DEMO_VIEWS.find(({ path }) => path === area);
  if (root !== DEMO_PATH || !view) return null;
  const stage = DEMO_STAGES.find(({ key }) => key === stageKey) ?? null;
  return {
    view: view.key,
    stage,
    page: (stage || !stageKey ? page : [stageKey, ...page]).join('/'),
  };
}

export function demoPageLink(
  view: DemoViewKey,
  stage: DemoStageKey | null,
  page: string,
): string[] {
  return [
    '/',
    LEAGUE_ZONE_PATH,
    DEMO_VIEWS.find(({ key }) => key === view)!.slug,
    ...(stage ? [TOURNAMENTS_PATH, stage] : []),
    ...page.split('/').filter(Boolean),
  ];
}
