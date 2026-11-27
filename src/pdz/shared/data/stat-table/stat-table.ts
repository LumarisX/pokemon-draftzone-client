import { bstColor, scoreColor, statColor } from '@pdz/core/utils/styling';
import {
  formatScore,
  ScoreKey,
  SCORES,
  Stat,
  StatScores,
  StatsTable,
} from '@pdz/shared/data';

export type StatTableKey = Stat | 'bst' | ScoreKey;

export type StatTableSort = { active: string; direction: 'asc' | 'desc' };

export type StatTableStats = {
  baseStats: StatsTable;
  bst: number;
  scores?: StatScores;
};

export type StatTableEntry = StatTableStats & {
  name: string;
  types: readonly string[];
  abilities: readonly string[];
};

export type StatTableColumn = {
  key: StatTableKey;
  label: string;
  icon?: string;
  score: boolean;
  base: boolean;
  start: boolean;
  end: boolean;
};

const BASE_COLUMNS: { key: Stat | 'bst'; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'ATK' },
  { key: 'def', label: 'DEF' },
  { key: 'spa', label: 'SPA' },
  { key: 'spd', label: 'SPD' },
  { key: 'spe', label: 'SPE' },
  { key: 'bst', label: 'BST' },
];

function columnGroup(
  entries: readonly { key: StatTableKey; label: string; icon?: string }[],
  score: boolean,
): StatTableColumn[] {
  return entries.map((entry, index) => ({
    ...entry,
    score,
    base: !score && entry.key !== 'bst',
    start: index === 0,
    end: index === entries.length - 1,
  }));
}

export const STAT_TABLE_COLUMNS: readonly StatTableColumn[] = [
  ...columnGroup(BASE_COLUMNS, false),
  ...columnGroup(SCORES, true),
];

export function isScoreKey(key: StatTableKey): key is ScoreKey {
  return SCORES.some((score) => score.key === key);
}

export function statTableValue(
  source: StatTableStats,
  key: StatTableKey,
): number | undefined {
  if (key === 'bst') return source.bst;
  if (isScoreKey(key)) return source.scores?.[key];
  return source.baseStats[key];
}

export function statTableText(
  key: StatTableKey,
  value: number | undefined,
): string | number | undefined {
  return isScoreKey(key) ? formatScore(value) : value;
}

export function statTableColor(
  key: StatTableKey,
  value: number | undefined,
  neutral: number,
): string | undefined {
  if (isScoreKey(key)) return scoreColor(value);
  return key === 'bst' ? bstColor(value, neutral) : statColor(value, neutral);
}
