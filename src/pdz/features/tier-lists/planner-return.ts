import { inject } from '@angular/core';
import { ActivatedRoute, Router, UrlTree } from '@angular/router';
import {
  PLANNER_PLAN_PARAM,
  PlannerLink,
  plannerLinkForList,
  plannerLinkForPlan,
} from './tier-list-links';

export type PlannerReturn = {
  params: Record<string, string>;
  back: UrlTree;
  format: string;
  ruleset: string;
  finish(slug: string): Promise<boolean>;
};

export function injectPlannerReturn(): PlannerReturn | null {
  const router = inject(Router);
  const query = inject(ActivatedRoute).snapshot.queryParamMap;
  const plan = query.get(PLANNER_PLAN_PARAM);
  if (!plan) return null;
  const tree = ({ path, queryParams }: PlannerLink) =>
    router.createUrlTree(path, { queryParams });
  return {
    params: { [PLANNER_PLAN_PARAM]: plan },
    back: tree(plannerLinkForPlan(plan)),
    format: query.get('format') ?? '',
    ruleset: query.get('ruleset') ?? '',
    finish: (slug) => router.navigateByUrl(tree(plannerLinkForList(slug, plan))),
  };
}
