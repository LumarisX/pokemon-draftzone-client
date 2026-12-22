import { DraftPokemon } from '@pdz/features/drafts/draft.model';

export type PokemonSearchOption = DraftPokemon & {
  cost?: number;
  tier?: string;
};

export type SearchTier = { name: string; cost?: number };

export type SearchRow = {
  id: string;
  tier: SearchTier | null;
  option: PokemonSearchOption | null;
  tierLabel?: string;
  cost?: number;
};

const COST_NAME = /^(\d+(?:\.\d+)?)\s*(?:points?|pts?)?$/i;

export function tierNamesCost(
  tier: string | undefined,
  cost: number | null | undefined,
): boolean {
  const match = tier?.trim().match(COST_NAME);
  return !!match && Number(match[1]) === cost;
}

export function flatRows(options: readonly PokemonSearchOption[]): SearchRow[] {
  return options.map((option) => ({
    id: option.id,
    tier: null,
    option,
    tierLabel: option.tier,
    cost: tierNamesCost(option.tier, option.cost) ? undefined : option.cost,
  }));
}

export function tierRows(options: readonly PokemonSearchOption[]): SearchRow[] {
  if (!options.some((option) => option.tier)) return flatRows(options);

  const groups = new Map<string, PokemonSearchOption[]>();
  for (const option of options) {
    const name = option.tier || 'Other';
    const group = groups.get(name);
    if (group) group.push(option);
    else groups.set(name, [option]);
  }

  return [...groups].flatMap(([name, group], index) => {
    const cost = group[0].cost;
    const shared = group.every((option) => option.cost === cost);
    const tier: SearchTier = {
      name,
      cost: shared && !tierNamesCost(name, cost) ? cost : undefined,
    };
    const rows: SearchRow[] = group.map((option) => ({
      id: option.id,
      tier,
      option,
      cost: shared ? undefined : option.cost,
    }));
    return index ? [{ id: `tier:${name}`, tier, option: null }, ...rows] : rows;
  });
}

export function tierAt(
  rows: readonly SearchRow[],
  index: number,
): SearchTier | null {
  const row = rows[index];
  if (!row) return null;
  return row.option ? row.tier : (rows[index - 1]?.tier ?? row.tier);
}

export function tierStart(rows: readonly SearchRow[], index: number): number {
  const tier = rows[index]?.tier;
  if (!tier) return 0;
  return rows.findIndex((row) => row.option && row.tier === tier);
}
