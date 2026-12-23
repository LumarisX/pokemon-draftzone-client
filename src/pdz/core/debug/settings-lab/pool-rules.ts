import {
  DraftPoolValue,
  SettingsValue,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { shortDuration } from './settings-lab.model';

export const SHARED_KEYS = [
  'sequentialTurns',
  'orderProgression',
  'pickTimerMinutes',
  'draftStart',
  'draftEnd',
  'allowDuplicates',
  'allowRemovals',
  'picksVisibleTo',
] as const satisfies readonly (keyof DraftPoolValue)[];

export type SharedKey = (typeof SHARED_KEYS)[number];
export type SharedPool = Pick<DraftPoolValue, SharedKey>;

export const SHARED_LABELS: Record<SharedKey, string> = {
  sequentialTurns: 'Teams Take Turns',
  orderProgression: 'Pick Order',
  pickTimerMinutes: 'Time per Turn',
  draftStart: 'Drafting Opens',
  draftEnd: 'Drafting Closes',
  allowDuplicates: 'Duplicate Pokémon',
  allowRemovals: 'Take Back a Pick',
  picksVisibleTo: 'Hidden Picks',
};

const FIXED_ONCE_STARTED: ReadonlySet<SharedKey> = new Set([
  'sequentialTurns',
  'orderProgression',
  'pickTimerMinutes',
  'allowDuplicates',
]);

const ORDER_NAMES: Record<DraftPoolValue['orderProgression'], string> = {
  snake: 'Snake',
  linear: 'Linear',
  thuemorse: 'Thue–Morse',
};

const MOST_LISTED = 2;

export function fixedOnceStarted(key: SharedKey): boolean {
  return FIXED_ONCE_STARTED.has(key);
}

export function sharedFrom(pool: DraftPoolValue): SharedPool {
  return Object.fromEntries(
    SHARED_KEYS.map((key) => [key, pool[key]]),
  ) as SharedPool;
}

export function appliesTo(
  key: SharedKey,
  pool: SharedPool,
  clockMode: SettingsValue['clockMode'],
): boolean {
  switch (key) {
    case 'orderProgression':
    case 'allowRemovals':
      return pool.sequentialTurns;
    case 'pickTimerMinutes':
      return pool.sequentialTurns && clockMode === 'turn';
    default:
      return true;
  }
}

function dateText(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function ruleText(key: SharedKey, pool: SharedPool): string {
  switch (key) {
    case 'sequentialTurns':
      return pool.sequentialTurns ? 'takes turns' : 'no turns';
    case 'orderProgression':
      return `${ORDER_NAMES[pool.orderProgression]} order`;
    case 'pickTimerMinutes':
      return `${shortDuration(pool.pickTimerMinutes * 60)} per turn`;
    case 'draftStart':
      return pool.draftStart
        ? `opens ${dateText(pool.draftStart)}`
        : 'no opening time';
    case 'draftEnd':
      return pool.draftEnd
        ? `closes ${dateText(pool.draftEnd)}`
        : 'no closing time';
    case 'allowDuplicates':
      return pool.allowDuplicates ? 'duplicates allowed' : 'no duplicates';
    case 'allowRemovals':
      return pool.allowRemovals ? 'picks can be undone' : 'picks are final';
    case 'picksVisibleTo':
      return pool.picksVisibleTo === 'ownTeam'
        ? 'hidden picks'
        : 'visible picks';
  }
}

export function differencesText(
  keys: readonly SharedKey[],
  pool: SharedPool,
): string {
  if (keys.length > MOST_LISTED) return `${keys.length} different settings`;
  const text = keys.map((key) => ruleText(key, pool)).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
