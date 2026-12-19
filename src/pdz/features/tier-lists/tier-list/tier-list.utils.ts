import { formatScore, StatScores, Type } from '@pdz/shared/data';
import { TierPokemon } from '../tier-list.model';

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/\s/g, '');
}

type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe' | 'bst';

function parseStatFilter(search: string): {
  stat: StatKey;
  operator: '>' | '<' | '>=' | '<=';
  value: number;
} | null {
  const match = search.match(/^(hp|atk|def|spa|spd|spe|bst)(>=|<=|>|<)(\d+)$/);
  if (!match) return null;
  const [, stat, operator, value] = match as [
    string,
    StatKey,
    '>' | '<' | '>=' | '<=',
    string,
  ];
  return { stat, operator, value: Number(value) };
}

function matchesStatFilter(
  pokemon: TierPokemon,
  filter: {
    stat: StatKey;
    operator: '>' | '<' | '>=' | '<=';
    value: number;
  },
): boolean {
  const statValue =
    filter.stat === 'bst' ? pokemon.bst : pokemon.stats[filter.stat];
  switch (filter.operator) {
    case '>':
      return statValue > filter.value;
    case '<':
      return statValue < filter.value;
    case '>=':
      return statValue >= filter.value;
    case '<=':
      return statValue <= filter.value;
  }
}

function parseTypeFilter(search: string): { types: string[] } | null {
  const match = search.match(/^type=(.+)$/);
  if (!match) return null;
  return { types: match[1].split('/').filter(Boolean) };
}

export function matchesSearchText(
  pokemon: TierPokemon,
  searchText: string = '',
): boolean {
  const normalizedSearch = searchText.split(',').map(normalizeText);
  return normalizedSearch.every((search) => {
    if (search === '') return true;
    const statFilter = parseStatFilter(search);
    if (statFilter) return matchesStatFilter(pokemon, statFilter);
    const typeFilter = parseTypeFilter(search);
    if (typeFilter) {
      return typeFilter.types.every((t) =>
        pokemon.types?.some((pt) => normalizeText(pt) === normalizeText(t)),
      );
    }
    return (
      pokemon.types?.some((type) => normalizeText(type).includes(search)) ||
      pokemon.abilities?.some((ability) =>
        normalizeText(ability).includes(search),
      ) ||
      normalizeText(pokemon.name).includes(search)
    );
  });
}

export function filterBySearch(
  pokemon: TierPokemon,
  filteredTypes: Type[],
  searchText: string = '',
): boolean {
  return (
    pokemon.types.some((type) => filteredTypes.includes(type)) &&
    matchesSearchText(pokemon, searchText)
  );
}

export const UNTIERED_LABEL = 'Untiered';
export const BANNED_LABEL = 'Banned';

const RESERVED_TIER_NAMES = new Set(['untiered', 'banned', 'ban']);

export function isReservedTierName(name: string): boolean {
  return RESERVED_TIER_NAMES.has(name.trim().toLowerCase());
}

export type ListBans = { moves: string[]; abilities: string[] };

export function toBanId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function makeWarningString({
  banned,
  bannedAbilities,
  notes,
}: Pick<TierPokemon, 'banned' | 'bannedAbilities' | 'notes'>): string {
  const bans = [
    ...(banned?.tera ? ['Terastalization'] : []),
    ...(bannedAbilities ?? []),
  ];
  return [
    ...(bans.length ? [`Banned: ${bans.join(', ')}`] : []),
    ...(notes ? [`Note: ${notes}`] : []),
  ].join(' ');
}

export type SortOption =
  | 'Name'
  | 'BST'
  | 'HP'
  | 'ATK'
  | 'DEF'
  | 'SPA'
  | 'SPD'
  | 'SPE'
  | 'Overall'
  | 'Power'
  | 'Bulk'
  | 'Speed';

export const SORT_OPTIONS: readonly {
  value: SortOption;
  label: string;
  group: string;
}[] = [
  { value: 'Name', label: 'A-Z', group: 'Name' },
  { value: 'BST', label: 'BST', group: 'Base Stats' },
  { value: 'HP', label: 'HP', group: 'Base Stats' },
  { value: 'ATK', label: 'Attack', group: 'Base Stats' },
  { value: 'DEF', label: 'Defense', group: 'Base Stats' },
  { value: 'SPA', label: 'Sp. Atk', group: 'Base Stats' },
  { value: 'SPD', label: 'Sp. Def', group: 'Base Stats' },
  { value: 'SPE', label: 'Speed', group: 'Base Stats' },
  { value: 'Overall', label: 'Overall Score', group: 'Scores' },
  { value: 'Power', label: 'Power Score', group: 'Scores' },
  { value: 'Bulk', label: 'Bulk Score', group: 'Scores' },
  { value: 'Speed', label: 'Speed Score', group: 'Scores' },
];

const byScore =
  (key: keyof StatScores) =>
  (x: TierPokemon, y: TierPokemon): number =>
    (y.scores?.[key] ?? -1) - (x.scores?.[key] ?? -1);

export const SORT_MAP: Record<
  SortOption,
  (x: TierPokemon, y: TierPokemon) => number
> = {
  BST: (x, y) => y.bst - x.bst,
  HP: (x, y) => y.stats.hp - x.stats.hp,
  ATK: (x, y) => y.stats.atk - x.stats.atk,
  DEF: (x, y) => y.stats.def - x.stats.def,
  SPA: (x, y) => y.stats.spa - x.stats.spa,
  SPD: (x, y) => y.stats.spd - x.stats.spd,
  SPE: (x, y) => y.stats.spe - x.stats.spe,
  Overall: byScore('overall'),
  Power: byScore('power'),
  Bulk: byScore('bulk'),
  Speed: byScore('speed'),
  Name: (x, y) => x.id.localeCompare(y.id),
};

const SORT_STATS: Partial<
  Record<SortOption, { label: string; value: (p: TierPokemon) => string }>
> = {
  BST: { label: 'BST', value: (p) => `${p.bst}` },
  HP: { label: 'HP', value: (p) => `${p.stats.hp}` },
  ATK: { label: 'Atk', value: (p) => `${p.stats.atk}` },
  DEF: { label: 'Def', value: (p) => `${p.stats.def}` },
  SPA: { label: 'SpA', value: (p) => `${p.stats.spa}` },
  SPD: { label: 'SpD', value: (p) => `${p.stats.spd}` },
  SPE: { label: 'Spe', value: (p) => `${p.stats.spe}` },
  Overall: { label: 'Overall', value: (p) => formatScore(p.scores?.overall) },
  Power: { label: 'Power', value: (p) => formatScore(p.scores?.power) },
  Bulk: { label: 'Bulk', value: (p) => formatScore(p.scores?.bulk) },
  Speed: { label: 'Speed', value: (p) => formatScore(p.scores?.speed) },
};

export function sortedStat(
  option: SortOption,
  pokemon: TierPokemon,
): { label: string; value: string } | null {
  const stat = SORT_STATS[option];
  if (!stat) return null;
  const value = stat.value(pokemon);
  return value ? { label: stat.label, value } : null;
}
