import { DEFAULT_RULESET } from '@pdz/core/rulesets';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { StatTableStats } from '@pdz/shared/data/stat-table/stat-table';

export type MegaRule = 'none' | 'one' | 'any';

export type TierCount = { tier: string; count: number };

export type QuickDraftSettings = {
  ruleset: string;
  format: string;
  rerolls: number;
  megas: MegaRule;
  tiers: TierCount[];
};

export type QuickDraftTemplate = {
  size: number;
  rerolls: number;
  tiers: TierCount[];
};

export type QuickDraftSetup = {
  hasMegas: boolean;
  tiers: {
    name: string;
    count: number;
    examples: { id: string; name: string }[];
  }[];
  templates: QuickDraftTemplate[];
};

export type QuickDraftPokemon = Pokemon<
  StatTableStats & {
    tier: string;
    types: string[];
    abilities: string[];
    level: number;
  }
>;

export type QuickDraftPlayer = {
  id: string;
  name: string;
  finished: boolean;
  picks: QuickDraftPokemon[];
};

export type QuickDraftRoom = {
  code: string;
  version: number;
  status: 'lobby' | 'drafting' | 'done';
  settings: QuickDraftSettings;
  totalPicks: number;
  hostId: string;
  youId: string | null;
  players: QuickDraftPlayer[];
  options: QuickDraftPokemon[];
  rerolls: number;
};

export const MAX_PICKS = 24;
export const MAX_REROLLS = 10;
export const MAX_NAME_LENGTH = 20;
export const ROOM_CODE_LENGTH = 5;

export const DEFAULT_SETTINGS: QuickDraftSettings = {
  ruleset: DEFAULT_RULESET,
  format: 'Singles',
  rerolls: 1,
  megas: 'one',
  tiers: [],
};

export const MEGA_LABELS: Record<MegaRule, string> = {
  none: 'No Megas',
  one: 'One Mega',
  any: 'Any Megas',
};

export function pickTiers(tiers: readonly TierCount[]): string[] {
  return tiers.flatMap(({ tier, count }) =>
    Array.from({ length: count }, () => tier),
  );
}

export function sameTiers(
  a: readonly TierCount[],
  b: readonly TierCount[],
): boolean {
  const key = (tiers: readonly TierCount[]) =>
    tiers
      .filter(({ count }) => count > 0)
      .map(({ tier, count }) => `${tier}:${count}`)
      .sort()
      .join();
  return key(a) === key(b);
}

export function describeTiers(tiers: readonly TierCount[]): string {
  return tiers
    .filter(({ count }) => count > 0)
    .map(({ tier, count }) => `${count} ${tier}`)
    .join(', ');
}

export function toPaste(team: readonly QuickDraftPokemon[]): string {
  return team
    .map(({ name, level }) =>
      level === 100 ? `${name}\n` : `${name}\nLevel: ${level}\n`,
    )
    .join('\n');
}
