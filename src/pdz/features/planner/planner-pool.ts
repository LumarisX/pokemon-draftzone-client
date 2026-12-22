import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { LeagueTier } from '@pdz/features/tier-lists/tier-list.model';
import { TierListView } from '@pdz/features/tier-lists/tier-list.service';
import { PokemonSearchOption } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { StatScores } from '@pdz/shared/data';
import { BehaviorSubject } from 'rxjs';

export type PlannerTier = {
  tier: string;
  cost: number | null;
  rank: number;
  scores?: StatScores;
  bannedAbilities?: string[];
};

export type PlannerPool = {
  name: string;
  format: string;
  ruleset: string;
  tiers: ReadonlyMap<string, PlannerTier>;
  options$: BehaviorSubject<DraftPokemon[]>;
  link: string[];
  view: TierListView;
};

export function cheapestCost(pool: PlannerPool | null): number | null {
  const costs = [...(pool?.tiers.values() ?? [])]
    .map((entry) => entry.cost)
    .filter((cost): cost is number => cost !== null);
  return costs.length ? Math.min(...costs) : null;
}

export type PlanTierList = { slug: string; name: string };

export type PlanListState =
  | { status: 'loading' | 'failed' | 'unavailable' }
  | { status: 'ready'; pool: PlannerPool };

export function tierEntries(tierList: readonly LeagueTier[]): {
  tiers: Map<string, PlannerTier>;
  options: PokemonSearchOption[];
} {
  const tiers = new Map<string, PlannerTier>();
  const options: PokemonSearchOption[] = [];

  tierList.forEach((tier, rank) => {
    for (const pokemon of tier.pokemon) {
      if (pokemon.draftBanned || tiers.has(pokemon.id)) continue;
      tiers.set(pokemon.id, {
        tier: tier.name,
        cost: tier.cost ?? null,
        rank,
        scores: pokemon.scores,
        ...(pokemon.banned?.abilities?.length && {
          bannedAbilities: pokemon.banned.abilities,
        }),
      });
      options.push({
        id: pokemon.id,
        name: pokemon.name,
        tier: tier.name,
        ...(tier.cost != null ? { cost: tier.cost } : {}),
      });
    }
  });

  return { tiers, options };
}

export function poolFromTierList(slug: string, view: TierListView): PlannerPool {
  const { tiers, options } = tierEntries(view.tierList);
  return {
    name: view.name ?? '',
    format: view.format ?? '',
    ruleset: view.ruleset ?? '',
    tiers,
    options$: new BehaviorSubject<DraftPokemon[]>(options),
    link: ['/', TIER_LIST_PATH, slug],
    view,
  };
}

export function readPlanTierList(value: unknown): PlanTierList | null {
  if (!value || typeof value !== 'object') return null;
  const { slug, name } = value as Record<string, unknown>;
  if (typeof slug !== 'string' || !slug) return null;
  return { slug, name: typeof name === 'string' ? name : '' };
}
