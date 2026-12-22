import { describeZone } from '@pdz/shared/time/timezone';
import { League } from '@pdz/features/league-zone/league.interface';
import { formatDeadlineLong } from '@pdz/features/league-zone/schedule/schedule-format';
import { ordinal } from '@pdz/features/league-zone/schedule/schedule.model';
import {
  OrderProgression,
  TIEBREAKER_OPTIONS,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { RulesPool, RulesSettings, RuleTopic } from './rules-lab.types';

export interface RosterTier {
  label: string;
  required: number;
  optional: number;
  cap: string | null;
}

export interface RosterView {
  size: string;
  budget: number | null;
  required: number;
  optional: number;
  tiers: RosterTier[];
}

export interface OrderView {
  text: string;
  progression: OrderProgression | null;
}

export interface DraftSetup {
  order: OrderView | null;
  clock: string | null;
  duplicates: string | null;
}

export interface DraftView {
  roster: RosterView;
  shared: DraftSetup;
  pools: ({ name: string } & DraftSetup)[];
  clockNotes: string[];
}

const ORDER_TEXT: Record<OrderProgression, string> = {
  snake: 'Snake order',
  linear: 'Linear order',
  thuemorse: 'Thue–Morse order',
};

const SKIP_NOTES: Record<League.SkipPenalty, string> = {
  none: '',
  'three-quarters': 'Cut by a quarter after each skip',
  half: 'Halved after each skip',
};

const MIN_TURN_SECONDS = 60;

export function hasTopicSettings(
  topic: RuleTopic,
  settings: RulesSettings,
): boolean {
  switch (topic) {
    case 'draft':
      return true;
    case 'trades':
      return settings.tradePointLimit !== null || !!settings.tradeDeadline;
    case 'battles':
    case 'bans':
      return false;
    case 'standings':
      return settings.standings !== null;
    case 'prizes':
      return settings.prizeSplit.length > 0;
  }
}

export function draftView(settings: RulesSettings): DraftView {
  const { pools } = settings;
  const anyDuplicates = pools.some((pool) => pool.allowDuplicates);
  const setups = pools.map((pool) => ({
    name: pool.name,
    order: orderView(pool),
    clock: clockView(pool, settings),
    duplicates: anyDuplicates ? duplicatesText(pool) : null,
  }));
  const differs = (key: keyof DraftSetup) =>
    new Set(setups.map((setup) => JSON.stringify(setup[key]))).size > 1;
  const order = differs('order');
  const clock = differs('clock');
  const duplicates = differs('duplicates');
  const first = setups.at(0);
  const clockNotes = pools.some((pool) => pool.timed)
    ? timerNotes(settings)
    : [];

  return {
    roster: rosterView(settings),
    shared: {
      order: order ? null : (first?.order ?? null),
      clock: clock
        ? clockNotes.length
          ? 'Pick timer'
          : null
        : (first?.clock ?? null),
      duplicates: duplicates ? null : (first?.duplicates ?? null),
    },
    pools:
      order || clock || duplicates
        ? setups.map((setup) => ({
            name: setup.name,
            order: order ? setup.order : null,
            clock: clock ? (setup.clock ?? 'No pick timer') : null,
            duplicates: duplicates ? setup.duplicates : null,
          }))
        : [],
    clockNotes,
  };
}

export function rosterView({
  draftCount: { min, max },
  pointTotal,
  tiers,
}: RulesSettings): RosterView {
  const ruled = tiers.filter((tier) => tier.required > 0 || tier.max !== null);
  const required = ruled.reduce((sum, tier) => sum + tier.required, 0);
  const free = Math.max(0, min - required);
  const optional = Math.max(0, max - Math.max(min, required));

  return {
    size: min === max ? `${min}` : `${min} to ${max}`,
    budget: pointTotal,
    required: Math.max(min, required),
    optional,
    tiers: [
      ...ruled.map((tier) => ({
        label: tier.name,
        required: tier.required,
        optional: 0,
        cap:
          tier.max === null || tier.max === tier.required
            ? null
            : `${tier.max} at most`,
      })),
      ...(ruled.length && (free || optional)
        ? [{ label: 'Any Tier', required: free, optional, cap: null }]
        : []),
    ],
  };
}

export function forfeitText({ forfeit }: RulesSettings): string | null {
  const parts = [
    forfeit.gameDiff ? plural(forfeit.gameDiff, 'game') : '',
    forfeit.pokemonDiff ? `${forfeit.pokemonDiff} Pokémon` : '',
  ].filter(Boolean);
  return parts.length ? `A forfeit loses by ${parts.join(' and ')}` : null;
}

export function tradeNotes({ tradeDeadline }: RulesSettings): string[] {
  return [
    'Organizers approve every trade',
    ...(tradeDeadline
      ? [
          `${tradeDeadline.round} trades close ${formatDeadlineLong(tradeDeadline.closes)}`,
        ]
      : []),
  ];
}

export function tiebreakerLabels(settings: RulesSettings): string[] {
  return (settings.standings?.tiebreakers ?? []).map(
    (tiebreaker) =>
      TIEBREAKER_OPTIONS.find(({ value }) => value === tiebreaker)?.label ??
      tiebreaker,
  );
}

export function prizeRows(settings: RulesSettings) {
  return settings.prizeSplit.map(({ place, percent }) => ({
    place: ordinal(place),
    percent,
  }));
}

export function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

function duplicatesText(pool: RulesPool): string {
  return pool.allowDuplicates
    ? 'Teams can draft the same Pokémon'
    : 'Each Pokémon goes to one team';
}

function orderView(pool: RulesPool): OrderView {
  return pool.sequentialTurns
    ? {
        text: ORDER_TEXT[pool.orderProgression],
        progression: pool.orderProgression,
      }
    : { text: 'Teams pick at the same time', progression: null };
}

function clockView(
  pool: RulesPool,
  { draftClock }: RulesSettings,
): string | null {
  if (!pool.timed) return null;
  if (draftClock.mode === 'bank')
    return `${duration(draftClock.bank.start)} for the whole draft`;
  if (pool.timerLength === null) return null;
  return `${duration(Math.max(MIN_TURN_SECONDS, pool.timerLength))} per pick`;
}

function timerNotes({ draftClock }: RulesSettings): string[] {
  const { mode, bank, skipPenalty, penaltyWearsOff } = draftClock;
  const rules =
    mode === 'bank'
      ? [
          bank.perPick ? `+${duration(bank.perPick)} for every pick` : '',
          bank.max === undefined ? '' : `${duration(bank.max)} at most`,
          bank.turnLimit === undefined
            ? ''
            : `${duration(bank.turnLimit)} a turn`,
        ]
      : [
          SKIP_NOTES[skipPenalty],
          skipPenalty !== 'none' && penaltyWearsOff
            ? 'Each pick made in time takes a skip off'
            : '',
        ];
  return [...rules, pauseText(draftClock) ?? ''].filter(Boolean);
}

function pauseText({
  pauseHours: { mode, start, end, timezone },
}: RulesSettings['draftClock']): string | null {
  if (mode === 'off' || start === end) return null;
  if (mode === 'fixed' && !timezone) return null;
  const zone =
    mode === 'per-coach'
      ? "in each coach's timezone"
      : (describeZone(timezone!).short ?? timezone);
  return `Paused ${clockTime(start)} to ${clockTime(end)} ${zone}`;
}

function duration(seconds: number): string {
  const total = Math.max(1, Math.round(seconds / 60));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const units = [
    { count: days, unit: 'day' },
    { count: hours, unit: 'hour' },
    { count: minutes, unit: 'minute' },
  ].filter(({ count }) => count);
  return units.length === 1
    ? plural(units[0].count, units[0].unit)
    : units.map(({ count, unit }) => `${count}${unit[0]}`).join(' ');
}

function clockTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const hour = hours % 12 || 12;
  const half = hours < 12 ? 'AM' : 'PM';
  return minutes
    ? `${hour}:${String(minutes).padStart(2, '0')} ${half}`
    : `${hour} ${half}`;
}
