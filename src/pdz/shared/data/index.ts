export const STATS = [
  {
    id: 'hp',
    name: 'HP',
    full: 'HP',
  },
  {
    id: 'atk',
    name: 'Atk',
    full: 'Attack',
  },
  {
    id: 'def',
    name: 'Def',
    full: 'Defense',
  },
  {
    id: 'spa',
    name: 'SpA',
    full: 'Sp. Attack',
  },
  {
    id: 'spd',
    name: 'SpD',
    full: 'Sp. Defense',
  },
  {
    id: 'spe',
    name: 'Spe',
    full: 'Speed',
  },
] as const;

export type Stat = (typeof STATS)[number]['id'];

export const TYPES = [
  'Normal',
  'Grass',
  'Water',
  'Fire',
  'Electric',
  'Ground',
  'Rock',
  'Flying',
  'Ice',
  'Fighting',
  'Poison',
  'Bug',
  'Psychic',
  'Dark',
  'Ghost',
  'Dragon',
  'Steel',
  'Fairy',
] as const;

export const TERATYPES = [...TYPES, 'Stellar'] as const;

export const TYPECONDITIONS = [
  'brn',
  'par',
  'prankster',
  'tox',
  'psn',
  'frz',
  'slp',
  'powder',
  'sandstorm',
  'hail',
  'trapped',
] as const;

export type Type = (typeof TYPES)[number];

export type ExtendedType = Type | (typeof TYPECONDITIONS)[number];

export type StatsTable<T = number> = {
  [key in Stat]: T;
};

export type StatScores = {
  power: number;
  bulk: number;
  speed: number;
  overall: number;
};

export type ScoreKey = keyof StatScores;

export const SCORE_MAX = 10;

export const SCORE_MEDIAN = SCORE_MAX / 2;

export function displayScore(score: number): number {
  return Math.floor(Math.round(score * 1000) / 100) / 10;
}

export function formatScore(score: number | null | undefined): string {
  return score === null || score === undefined
    ? ''
    : displayScore(score).toFixed(1);
}

export const SCORES: readonly {
  key: ScoreKey;
  label: string;
  icon: string;
}[] = [
  { key: 'power', label: 'Power', icon: 'swords' },
  { key: 'bulk', label: 'Bulk', icon: 'shield' },
  { key: 'speed', label: 'Speed', icon: 'bolt' },
  { key: 'overall', label: 'Overall', icon: 'star' },
];
