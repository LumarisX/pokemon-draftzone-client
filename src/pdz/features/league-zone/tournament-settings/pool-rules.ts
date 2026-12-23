import {
  DraftPoolValue,
  SettingsValue,
  draftNotStarted,
} from './settings-schema';

export const POOL_ROW_KEYS = [
  'pickTimerEnabled',
  'pickTimerMinutes',
  'sequentialTurns',
  'orderProgression',
  'draftStart',
  'draftEnd',
  'allowDuplicates',
  'allowRemovals',
  'picksVisibleTo',
] as const satisfies readonly (keyof DraftPoolValue)[];

export const SHARED_KEYS = [
  ...POOL_ROW_KEYS,
  'channelId',
] as const satisfies readonly (keyof DraftPoolValue)[];

export type PoolRowKey = (typeof POOL_ROW_KEYS)[number];
export type SharedKey = (typeof SHARED_KEYS)[number];
export type SharedPool = Pick<DraftPoolValue, SharedKey>;

export type PoolRulesPayload = {
  sequentialTurns?: boolean;
  orderProgression?: DraftPoolValue['orderProgression'];
  noTimer?: boolean;
  timerLength?: number;
  draftStart?: string | null;
  draftEnd?: string | null;
  allowDuplicates?: boolean;
  allowRemovals?: boolean;
  picksVisibleTo?: DraftPoolValue['picksVisibleTo'];
  channelId?: string | null;
};

export const DEFAULT_TIMER_MINUTES = 60;

export const DEFAULT_SHARED: SharedPool = {
  pickTimerEnabled: true,
  pickTimerMinutes: DEFAULT_TIMER_MINUTES,
  sequentialTurns: true,
  orderProgression: 'snake',
  draftStart: '',
  draftEnd: '',
  allowDuplicates: false,
  allowRemovals: false,
  picksVisibleTo: 'everyone',
  channelId: '',
};

export const POOL_ROW_LABELS: Record<PoolRowKey, string> = {
  pickTimerEnabled: 'Use the Clock',
  pickTimerMinutes: 'Time per Turn',
  sequentialTurns: 'Teams Take Turns',
  orderProgression: 'Pick Order',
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

export function fixedInPool(key: SharedKey, pool: DraftPoolValue): boolean {
  return FIXED_ONCE_STARTED.has(key) && !draftNotStarted(pool.status);
}

export function sharedFrom(pool: SharedPool): SharedPool {
  return Object.fromEntries(
    SHARED_KEYS.map((key) => [key, pool[key]]),
  ) as SharedPool;
}

export function differingKeys(a: SharedPool, b: SharedPool): SharedKey[] {
  return SHARED_KEYS.filter((key) => a[key] !== b[key]);
}

export function appliesTo(
  key: PoolRowKey,
  pool: SharedPool,
  clockMode: SettingsValue['clockMode'],
): boolean {
  switch (key) {
    case 'orderProgression':
    case 'allowRemovals':
      return pool.sequentialTurns;
    case 'pickTimerEnabled':
      return pool.sequentialTurns && clockMode !== 'none';
    case 'pickTimerMinutes':
      return (
        pool.sequentialTurns && pool.pickTimerEnabled && clockMode === 'turn'
      );
    default:
      return true;
  }
}

function durationText(minutes: number): string {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = Math.round(minutes % 60);
  return (
    [days && `${days}d`, hours && `${hours}h`, rest && `${rest}m`]
      .filter(Boolean)
      .join(' ') || '0m'
  );
}

function dateText(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function ruleText(key: PoolRowKey, pool: SharedPool): string {
  switch (key) {
    case 'pickTimerEnabled':
      return pool.pickTimerEnabled ? 'uses the clock' : 'no clock';
    case 'pickTimerMinutes':
      return `${durationText(pool.pickTimerMinutes)} per turn`;
    case 'sequentialTurns':
      return pool.sequentialTurns ? 'takes turns' : 'no turns';
    case 'orderProgression':
      return `${ORDER_NAMES[pool.orderProgression]} order`;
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
  keys: readonly PoolRowKey[],
  pool: SharedPool,
): string {
  if (keys.length > MOST_LISTED) return `${keys.length} different settings`;
  const text = keys.map((key) => ruleText(key, pool)).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
