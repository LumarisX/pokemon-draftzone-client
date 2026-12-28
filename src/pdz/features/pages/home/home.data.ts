import { DEMO_TOURS, tourStepLink } from '@pdz/core/demo/demo-tours';
import { demoPageLink } from '@pdz/core/demo/demo-league';
import {
  PLANNER_PATH,
  TIER_LIST_PATH,
  TOOLS_PATH,
} from '@pdz/core/route-paths';
import { DraftOptions, Pokemon } from '@pdz/core/utils/pokemon';
import { TeamSlot } from '@pdz/core/utils/versus';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { League } from '@pdz/features/league-zone/league.interface';
import { ABOUT_MATCHUP } from '@pdz/features/pages/about/about-matchup.data';
import { TEAM_NAMES, teamLogo } from '@pdz/features/pages/about/about.fixtures';
import { Profile } from '@pdz/features/profile/profile.model';

const HOUR = 60 * 60 * 1000;
const EXAMPLE_REPLAY =
  'https://replay.pokemonshowdown.com/dl-gen9paldeadexdraft-154477';

type HomeLink = {
  path: readonly unknown[];
  queryParams?: Record<string, string>;
};

export type HomeStart = HomeLink & {
  key: 'learn' | 'look' | 'track' | 'run';
  title: string;
  text: string;
};

export type HomeTool = HomeLink & {
  icon: string;
  title: string;
  text: string;
};

export const HOME_STARTS: readonly HomeStart[] = [
  {
    ...tourStepLink({ tour: 'new', index: 0 }),
    key: 'learn',
    title: 'Learn How Draft Works',
    text: `See a whole season in a ${DEMO_TOURS.new.length}-step tour.`,
  },
  {
    path: demoPageLink('coach', 'mid-season', ''),
    key: 'look',
    title: 'Look Around a League',
    text: 'Open a full example season. No account needed.',
  },
  {
    path: draftLinks('').create,
    key: 'track',
    title: "Track the League You're In",
    text: 'Spreadsheet, Discord or another site. Only you need an account.',
  },
  {
    ...tourStepLink({ tour: 'organizer', index: 0 }),
    key: 'run',
    title: 'Run Your Own League',
    text: 'See sign-ups, scores and trades from the organizer side.',
  },
];

export type HomeStepKey = 'draft' | 'prep' | 'battle' | 'standings' | 'career';

export type HomeStep = HomeLink & {
  key: HomeStepKey;
  title: string;
  draft: string;
  here: string;
  action: string;
  example?: HomeLink & { label: string };
};

export const HOME_STEPS: readonly HomeStep[] = [
  {
    key: 'draft',
    title: 'Draft a Team',
    draft:
      "Coaches take turns picking Pokémon. Once one is picked, it's usually off the board for everyone else.",
    here: "Draft live, or queue your picks ahead. The Discord bot pings you when it's your turn.",
    action: 'Plan a Team',
    path: ['/', PLANNER_PATH],
  },
  {
    key: 'prep',
    title: 'Prep for Your Opponent',
    draft: 'You battle one coach per round. Plan how best to seize victory!',
    here: 'Matchup information is laid out for easy comparison, including speed tiers, coverage, types and more.',
    action: 'Compare Two Teams',
    path: ['/', TOOLS_PATH, 'quick-matchup'],
  },
  {
    key: 'battle',
    title: 'Battle and Send the Replay',
    draft: 'Matches are usually played on Pokémon Showdown.',
    here: 'Paste the replay link, and the replay analyzer takes care of the details for you. Scores, KOs and turn events are all tracked at once.',
    action: 'Analyze a Replay',
    path: ['/', TOOLS_PATH, 'replay-analyzer'],
    example: {
      label: 'Example Analysis',
      path: ['/', TOOLS_PATH, 'replay-analyzer'],
      queryParams: { replay: EXAMPLE_REPLAY },
    },
  },
  {
    key: 'standings',
    title: 'Climb the Standings',
    draft: 'The best records make the playoffs.',
    here: 'An organizer approves each score and the table updates. Approve these three to see it.',
    action: 'Tour It as an Organizer',
    ...tourStepLink({ tour: 'organizer', index: 5 }),
  },
  {
    key: 'career',
    title: 'Start the Next Season',
    draft: 'Every season is a new draft with a new team.',
    here: 'Your record keeps adding up, including leagues you play somewhere else.',
    action: 'Track a League',
    path: draftLinks('').create,
  },
];

export const HOME_TOOLS: readonly HomeTool[] = [
  {
    path: ['/', PLANNER_PATH],
    icon: 'edit_note',
    title: 'Planner',
    text: 'Build a team against a budget before your draft.',
  },
  {
    path: ['/', TOOLS_PATH, 'quick-matchup'],
    icon: 'compare_arrows',
    title: 'Quick Matchup',
    text: 'Compare any two teams.',
  },
  {
    path: ['/', TOOLS_PATH, 'replay-analyzer'],
    icon: 'movie',
    title: 'Replay Analyzer',
    text: 'Get KOs, deaths and damage from a Showdown replay.',
  },
  {
    path: ['/', TOOLS_PATH, 'pokemon-search'],
    icon: 'search',
    title: 'Pokémon Search',
    text: 'Filter by type, stats, abilities and moves.',
  },
  {
    path: ['/', TIER_LIST_PATH],
    icon: 'format_list_numbered',
    title: 'Tier Lists',
    text: 'Browse what other leagues charge for each Pokémon.',
  },
  {
    path: ['/', TOOLS_PATH],
    icon: 'cyclone',
    title: 'All Tools',
    text: 'Random drafts, time zones and a wheel to spin.',
  },
];

type SpeedRow = {
  slot: TeamSlot;
  pokemon: Pokemon<DraftOptions>;
  speed: number;
};

const SLOTS: readonly TeamSlot[] = ['team1', 'team2'];

export const HOME_SPEEDS: readonly SpeedRow[] = ABOUT_MATCHUP.speedchart.teams
  .flatMap((team, index) =>
    team.map(({ id, name, spe }) => ({
      slot: SLOTS[index],
      pokemon: { id, name },
      speed: spe,
    })),
  )
  .sort((a, b) => b.speed - a.speed);

export const HOME_DRAFT_BASE = demoPageLink('coach', 'draft', '');
export const HOME_CAREER_LINK = demoPageLink(
  'coach',
  'finished',
  'teams/dallas-starmies',
);

const team = (name: string): League.PoolTeamRef => ({
  id: name,
  slug: '',
  name,
  logo: teamLogo(name),
});

const YOU = team(TEAM_NAMES.team1);

const pick = (
  id: string,
  name: string,
  by: string,
): League.PoolOverview['recentPicks'][number] => ({
  pokemon: { id, name },
  team: team(by),
  round: 5,
  timestamp: '',
});

export function homePool(now: number, picks?: number): League.PoolOverview {
  return {
    poolSlug: 'main',
    name: 'Main Pool',
    status: 'IN_PROGRESS',
    sequentialTurns: true,
    picksHidden: false,
    teamCount: 8,
    rounds: 8,
    progress: { done: 45, total: 64 },
    currentRound: 5,
    onTheClock: YOU,
    yourTeam: YOU,
    yourPickIn: 0,
    skipTime: new Date(now + 4 * HOUR).toISOString(),
    noTimer: false,
    recentPicks: [
      pick('glimmora', 'Glimmora', 'Arizona Lycanrocs'),
      pick('primarina', 'Primarina', TEAM_NAMES.team2),
      pick('garganacl', 'Garganacl', 'Minnesota Vileplume'),
      pick('irontreads', 'Iron Treads', 'Minnesota Nidokings'),
    ].slice(0, picks),
    pace: {},
  };
}

export const HOME_PROFILE: Profile = {
  career: {
    wins: 14,
    draws: 0,
    losses: 7,
    seasons: 3,
    winRate: 67,
    titles: 1,
    best: { placement: 1, of: 10 },
  },
  current: [],
  completed: [
    {
      id: 'home-1',
      kind: 'hosted',
      teamName: TEAM_NAMES.team1,
      logo: teamLogo(TEAM_NAMES.team1),
      leagueName: 'Route 1 Draft League',
      tournamentName: null,
      pokemon: [],
      record: { wins: 5, draws: 0, losses: 2 },
      outcome: { placement: 2, of: 8, label: null, champion: false },
      completedAt: '2026-11-20T00:00:00.000Z',
      hosted: {
        leagueSlug: 'demo-league',
        tournamentSlug: 'finished',
        teamSlug: 'dallas-starmies',
      },
      external: null,
      archive: null,
    },
    {
      id: 'home-2',
      kind: 'external',
      teamName: 'Arizona Lycanrocs',
      logo: teamLogo('Arizona Lycanrocs'),
      leagueName: 'Lakeside Draft Circuit',
      tournamentName: null,
      pokemon: [],
      record: { wins: 6, draws: 0, losses: 1 },
      outcome: { placement: 1, of: 10, label: null, champion: true },
      completedAt: '2026-07-11T00:00:00.000Z',
      hosted: null,
      external: { slug: 'sample' },
      archive: null,
    },
    {
      id: 'home-3',
      kind: 'external',
      teamName: 'Indiana Poisons',
      logo: teamLogo('Indiana Poisons'),
      leagueName: 'Lakeside Draft Circuit',
      tournamentName: null,
      pokemon: [],
      record: { wins: 3, draws: 0, losses: 4 },
      outcome: { placement: 6, of: 10, label: null, champion: false },
      completedAt: '2026-03-02T00:00:00.000Z',
      hosted: null,
      external: { slug: 'sample' },
      archive: null,
    },
  ],
  achievements: [],
  rankings: [],
};
