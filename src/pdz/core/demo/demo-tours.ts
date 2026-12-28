import {
  DemoStageKey,
  DemoViewKey,
  demoPageLink,
  parseDemoUrl,
} from './demo-league';

export type DemoTourKey = 'new' | 'league' | 'organizer';

export interface DemoTourStep {
  stage: DemoStageKey | null;
  page: string;
  section?: string;
  target: string;
  fallback?: string;
  title: string;
  text: string;
}

export interface DemoTourPlace {
  tour: DemoTourKey;
  index: number;
}

export const DEMO_TOUR_PARAM = 'tour';

const BOARD = 'pools/main/draft';
const NEXT_MATCH = 'matchups/week-5-4';
const PLAYED_MATCH = 'matchups/week-4-3';
const YOUR_TEAM = 'teams/dallas-starmies';

export const DEMO_TOUR_VIEW: Record<DemoTourKey, DemoViewKey> = {
  new: 'coach',
  league: 'coach',
  organizer: 'organizer',
};

export const DEMO_TOURS: Record<DemoTourKey, readonly DemoTourStep[]> = {
  new: [
    {
      stage: 'sign-ups',
      page: 'tier-list',
      target: 'tier',
      title: 'Every Pokémon Has a Price',
      text: 'Better Pokémon cost more of your budget.',
    },
    {
      stage: 'draft',
      page: BOARD,
      target: 'pick-order',
      title: 'The Draft',
      text: 'Coaches take turns picking.',
    },
    {
      stage: 'draft',
      page: BOARD,
      target: 'taken-pokemon',
      title: 'Taken Pokémon',
      text: "Once it's picked, nobody else can have it.",
    },
    {
      stage: 'draft',
      page: BOARD,
      target: 'draft-roster',
      title: 'Your Team',
      text: 'The Pokémon you pick are yours all season.',
    },
    {
      stage: 'mid-season',
      page: 'schedule',
      target: 'match-week-5-4',
      title: 'Schedule',
      text: 'See which coach you will battle every round.',
    },
    {
      stage: 'mid-season',
      page: `${NEXT_MATCH}/breakdown`,
      target: 'matchup-teams',
      title: 'Matchup Prep',
      text: "Compare your team with your opponent's before you battle.",
    },
    {
      stage: 'mid-season',
      page: `${NEXT_MATCH}/breakdown`,
      target: 'speed-chart',
      title: 'Speed Tiers',
      text: 'See which Pokémon will move first.',
    },
    {
      stage: 'mid-season',
      page: `${NEXT_MATCH}/breakdown`,
      target: 'type-chart',
      title: 'Type Chart',
      text: 'Find the types their team is weak to.',
    },
    {
      stage: 'mid-season',
      page: `${NEXT_MATCH}/breakdown/teambuilder`,
      target: 'opponent-sets',
      title: 'Teambuilder',
      text: 'Build your sets and see the damage they do.',
    },
    {
      stage: 'mid-season',
      page: 'standings',
      target: 'your-standing',
      title: 'Standings',
      text: 'Stay ahead of the pack to secure a playoff spot.',
    },
    {
      stage: 'playoffs',
      page: 'schedule',
      target: 'match-final',
      title: 'Playoffs',
      text: 'The best teams play for the title.',
    },
    {
      stage: null,
      page: 'hall-of-fame',
      target: 'champion',
      title: 'Hall of Fame',
      text: 'Every season is kept here.',
    },
  ],
  league: [
    {
      stage: 'draft',
      page: BOARD,
      target: 'pick-queue',
      title: 'Pick Queue',
      text: 'Queue picks ahead and it drafts for you.',
    },
    {
      stage: 'mid-season',
      page: `${NEXT_MATCH}/breakdown`,
      target: 'type-chart',
      title: 'Matchup Charts',
      text: 'Speed, types and coverage are already worked out.',
    },
    {
      stage: 'mid-season',
      page: NEXT_MATCH,
      target: 'match-time',
      title: 'Match Time',
      text: 'Both coaches see it in their own timezone.',
    },
    {
      stage: 'mid-season',
      page: PLAYED_MATCH,
      target: 'match-games',
      title: 'KO Recap',
      text: 'A replay link fills in every KO.',
    },
    {
      stage: 'mid-season',
      page: YOUR_TEAM,
      target: 'team-roster',
      title: 'Season Stats',
      text: 'KOs and games add up by themselves.',
    },
    {
      stage: 'mid-season',
      page: 'trades',
      target: 'trade',
      title: 'Trades',
      text: 'An approved trade updates both rosters.',
    },
  ],
  organizer: [
    {
      stage: 'sign-ups',
      page: 'manage',
      target: 'next-up',
      title: 'Running a Season',
      text: 'Your next step is always listed here.',
    },
    {
      stage: 'sign-ups',
      page: 'manage/settings',
      section: 'draft',
      target: 'draft-rules',
      title: 'Draft Rules',
      text: 'Set the budget, roster size and tier list yourself.',
    },
    {
      stage: 'sign-ups',
      page: 'manage/sign-ups',
      target: 'applicant',
      title: 'Sign-Ups',
      text: 'Accept coaches who signed up.',
    },
    {
      stage: 'draft',
      page: `manage/${BOARD}`,
      target: 'draft-control',
      title: 'Draft Control',
      text: 'Pause the draft, skip a turn or fix a pick.',
    },
    {
      stage: 'mid-season',
      page: 'manage/schedule',
      target: 'schedule-timeline',
      title: 'Schedule',
      text: 'Before round 1, pick a format to create every match.',
    },
    {
      stage: 'mid-season',
      page: 'manage/results',
      target: 'score-report',
      fallback: 'score-report-row',
      title: 'Results',
      text: 'Coaches report scores and you approve them.',
    },
    {
      stage: 'mid-season',
      page: 'manage/trades',
      target: 'pending-trade',
      title: 'Trades',
      text: 'Nothing changes until you approve it.',
    },
    {
      stage: 'mid-season',
      page: 'log',
      target: 'log-entries',
      title: 'Log',
      text: 'Every change is recorded with who made it.',
    },
    {
      stage: 'finished',
      page: 'manage/final-results',
      target: 'final-podium',
      title: 'Final Results',
      text: 'Completing the season adds it to the Hall of Fame.',
    },
  ],
};

function isTourKey(key: string): key is DemoTourKey {
  return Object.hasOwn(DEMO_TOURS, key);
}

export function tourPlaceFromUrl(url: string): DemoTourPlace | null {
  if (!parseDemoUrl(url)) return null;
  const query = url.split('#')[0].split('?')[1] ?? '';
  const [tour, number] = (
    new URLSearchParams(query).get(DEMO_TOUR_PARAM) ?? ''
  ).split('.');
  if (!isTourKey(tour)) return null;
  const index = Number(number) - 1;
  return DEMO_TOURS[tour][index] ? { tour, index } : null;
}

export function isAtTourStep(url: string, place: DemoTourPlace): boolean {
  const at = parseDemoUrl(url);
  const step = DEMO_TOURS[place.tour][place.index];
  return (
    at?.view === DEMO_TOUR_VIEW[place.tour] &&
    (at.stage?.key ?? null) === step.stage &&
    at.page === step.page
  );
}

export function tourStepLink({ tour, index }: DemoTourPlace): {
  path: string[];
  queryParams: Record<string, string>;
  fragment?: string;
} {
  const step = DEMO_TOURS[tour][index];
  return {
    path: demoPageLink(DEMO_TOUR_VIEW[tour], step.stage, step.page),
    queryParams: { [DEMO_TOUR_PARAM]: `${tour}.${index + 1}` },
    ...(step.section && { fragment: step.section }),
  };
}
