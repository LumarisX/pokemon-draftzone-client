import {
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  TIER_LIST_PATH,
} from '@pdz/core/route-paths';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';

export const PLANNER_TIER_LIST_PARAM = 'tierList';
export const PLANNER_PLAN_PARAM = 'plan';

export type PlanRef = { index: number; name: string };

export type NewListParams = { plan: string; format: string; ruleset: string };

export function planParam({ index, name }: PlanRef): string {
  return `${index}:${name}`;
}

export function readPlanParam(value: string | null): PlanRef | null {
  const match = value?.match(/^(\d+):(.*)$/s);
  return match ? { index: Number(match[1]), name: match[2] } : null;
}

function tournamentBase(league: LeagueZoneService): string[] | null {
  const leagueSlug = league.leagueSlug();
  const tournamentSlug = league.tournamentSlug();
  return leagueSlug && tournamentSlug
    ? ['/', LEAGUE_ZONE_PATH, leagueSlug, 'tournaments', tournamentSlug]
    : null;
}

export function tierListBase(
  league: LeagueZoneService,
  slug: string | null | undefined,
): string[] {
  const tournament = tournamentBase(league);
  return tournament
    ? [...tournament, 'tier-list']
    : ['/', TIER_LIST_PATH, slug ?? ''];
}

export type PlannerLink = {
  path: string[];
  queryParams: Record<string, string>;
};

export function plannerLinkForList(
  slug: string,
  plan?: string | null,
): PlannerLink {
  return {
    path: ['/', PLANNER_PATH],
    queryParams: {
      [PLANNER_TIER_LIST_PARAM]: slug,
      ...(plan && { [PLANNER_PLAN_PARAM]: plan }),
    },
  };
}

export function plannerLinkForPlan(plan: string): PlannerLink {
  return {
    path: ['/', PLANNER_PATH],
    queryParams: { [PLANNER_PLAN_PARAM]: plan },
  };
}

export function plannerLink(
  league: LeagueZoneService,
  slug: string,
): PlannerLink {
  const tournament = tournamentBase(league);
  return tournament
    ? { path: [...tournament, PLANNER_PATH], queryParams: {} }
    : plannerLinkForList(slug);
}
