import { League } from '@pdz/features/league-zone/league.interface';
import { ordinal } from '@pdz/features/league-zone/schedule/schedule.model';
import {
  OrderProgression,
  TIEBREAKER_OPTIONS,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { describeZone } from '@pdz/shared/time/timezone';
import {
  RosterGroup,
  PrizeStep,
  RuleItem,
  RuleLine,
  RuleView,
  RulesFacts,
  RulesContent,
  RulesPool,
} from './rules.types';

const MIN_TURN_SECONDS = 60;

const ORDER_TEXT: Record<OrderProgression, string> = {
  snake: 'Snake order',
  linear: 'Linear order',
  thuemorse: 'Thue–Morse order',
};

const PENALTY_NOTES = {
  none: '',
  'three-quarters': 'Turns are cut by a quarter after each skip.',
  half: 'Turns are cut in half after each skip.',
} as const;

type RuleSpec = {
  id: string;
  topic: League.RuleTopic;
  label: string;
  optional?: { byDefault: boolean };
  view: (facts: RulesFacts) => RuleView | null;
};

const RULES: readonly RuleSpec[] = [
  {
    id: 'format',
    topic: 'format',
    label: 'Format',
    view: ({ format }) => (format ? lead(format) : null),
  },
  {
    id: 'ruleset',
    topic: 'format',
    label: 'Ruleset',
    view: ({ ruleset }) => (ruleset ? lead(ruleset) : null),
  },
  {
    id: 'tierList',
    topic: 'format',
    label: 'Tier List',
    view: ({ tierList }) => (tierList ? lead(tierList) : null),
  },
  {
    id: 'platforms',
    topic: 'format',
    label: 'Played On',
    optional: { byDefault: true },
    view: ({ platforms }) =>
      platforms.length ? lead(listed(platforms)) : null,
  },
  { id: 'roster', topic: 'draft', label: 'Roster Size', view: rosterView },
  {
    id: 'budget',
    topic: 'draft',
    label: 'Point Budget',
    view: ({ pointTotal }) =>
      pointTotal === null ? null : lead(`${pointTotal}`, 'points to spend'),
  },
  { id: 'tiers', topic: 'draft', label: 'Picks per Tier', view: tiersView },
  {
    id: 'duplicates',
    topic: 'draft',
    label: 'Duplicate Pokémon',
    view: ({ pools }) =>
      pools.some((pool) => pool.allowDuplicates)
        ? poolLines(pools, (pool) => ({
            value: pool.allowDuplicates ? 'Duplicates' : 'No duplicates',
            text: pool.allowDuplicates ? 'allowed' : '',
          }))
        : line('Each Pokémon goes to one team'),
  },
  {
    id: 'overBudget',
    topic: 'draft',
    label: 'Over-Budget Picks',
    optional: { byDefault: false },
    view: (facts) =>
      facts.pointTotal !== null && !facts.enforceBudget
        ? line('Going over budget is allowed')
        : null,
  },
  {
    id: 'outsideTiers',
    topic: 'draft',
    label: 'Picks Outside Tier Limits',
    optional: { byDefault: false },
    view: (facts) =>
      ruledTiers(facts).length && !facts.enforceTierLimits
        ? line('Breaking the tier limits is allowed')
        : null,
  },
  {
    id: 'order',
    topic: 'draft',
    label: 'Pick Order',
    view: ({ pools }) =>
      poolLines(pools, (pool) =>
        pool.sequentialTurns
          ? {
              text: ORDER_TEXT[pool.orderProgression],
              progression: pool.orderProgression,
            }
          : { value: 'Everyone', text: 'picks at once' },
      ),
  },
  { id: 'clock', topic: 'draft', label: 'Clock', view: clockView },
  {
    id: 'skips',
    topic: 'draft',
    label: 'When Time Runs Out',
    optional: { byDefault: true },
    view: skipView,
  },
  {
    id: 'pause',
    topic: 'draft',
    label: 'Pause Hours',
    optional: { byDefault: true },
    view: pauseView,
  },
  {
    id: 'hiddenPicks',
    topic: 'draft',
    label: 'Hidden Picks',
    optional: { byDefault: true },
    view: ({ pools }) =>
      poolLines(pools, (pool) =>
        pool.hiddenPicks ? { text: 'Picks hidden from other teams' } : null,
      ),
  },
  {
    id: 'takeBack',
    topic: 'draft',
    label: 'Take Back a Pick',
    optional: { byDefault: false },
    view: ({ pools }) =>
      poolLines(pools, (pool) =>
        pool.sequentialTurns && pool.allowRemovals
          ? { text: 'Picks can be undone on your turn' }
          : null,
      ),
  },
  {
    id: 'forfeit',
    topic: 'matches',
    label: 'Forfeit Score',
    optional: { byDefault: false },
    view: forfeitView,
  },
  {
    id: 'points',
    topic: 'standings',
    label: 'Points per Match',
    view: ({ standings }) =>
      standings ? { kind: 'points', points: standings.points } : null,
  },
  {
    id: 'ties',
    topic: 'standings',
    label: 'Tiebreaker Order',
    view: ({ standings }) =>
      standings?.tiebreakers.length
        ? {
            kind: 'ties',
            labels: standings.tiebreakers.map(
              (id) =>
                TIEBREAKER_OPTIONS.find(({ value }) => value === id)?.label ??
                id,
            ),
          }
        : null,
  },
  { id: 'trades', topic: 'trades', label: 'Trades Allowed', view: tradesView },
  {
    id: 'tradeLimit',
    topic: 'trades',
    label: 'Trade Limit',
    view: ({ trades }) =>
      tradesOpen(trades) && trades.limit !== null
        ? lead(
            `${trades.limit}`,
            `trade ${trades.limit === 1 ? 'point' : 'points'} per team`,
          )
        : null,
  },
  {
    id: 'tradeApproval',
    topic: 'trades',
    label: 'Trade Approval',
    optional: { byDefault: true },
    view: tradeApprovalView,
  },
  {
    id: 'tradeDeadline',
    topic: 'trades',
    label: 'Next Trade Deadline',
    optional: { byDefault: true },
    view: ({ trades }) =>
      tradesOpen(trades) && trades.deadline
        ? lead(closingTime(trades.deadline.closes), trades.deadline.round)
        : null,
  },
  {
    id: 'prizes',
    topic: 'prizes',
    label: 'Prize Split',
    optional: { byDefault: true },
    view: ({ prizeSplit }) =>
      prizeSplit.length
        ? {
            kind: 'prizes',
            shares: prizeSteps(prizeSplit),
          }
        : null,
  },
];

export function ruleItems(
  facts: RulesFacts,
  shown: RulesContent['shown'],
): RuleItem[] {
  return RULES.flatMap(({ id, topic, label, optional, view: build }) => {
    const view = build(facts);
    if (!view) return [];
    return [
      {
        id,
        topic,
        label,
        optional: !!optional,
        shown: optional ? (shown[id] ?? optional.byDefault) : true,
        summary: summaryOf(view),
        view,
      },
    ];
  });
}

function prizeSteps(split: RulesFacts['prizeSplit']): PrizeStep[] {
  const most = Math.max(...split.map(({ percent }) => percent), 1);
  return split.map(({ place, percent }) => ({
    place: ordinal(place),
    percent,
    order: place === 1 ? 2 : place === 2 ? 1 : place,
    height: percent / most,
  }));
}

function line(text: string, help: string[] = []): RuleView {
  return { kind: 'lines', lines: [{ text, help, pools: null }] };
}

type PoolLine = Omit<RuleLine, 'pools' | 'help'> & { help?: string[] };

function lead(value: string, text = ''): RuleView {
  return { kind: 'lines', lines: [{ value, text, help: [], pools: null }] };
}

export function lineText({ value, text }: RuleLine): string {
  return [value, text].filter(Boolean).join(' ');
}

export function closingTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function poolLines(
  pools: readonly RulesPool[],
  read: (pool: RulesPool) => PoolLine | null,
): RuleView | null {
  const groups = new Map<string, { line: PoolLine; names: string[] }>();
  for (const pool of pools) {
    const line = read(pool);
    if (!line) continue;
    const key = JSON.stringify(line);
    const group = groups.get(key) ?? { line, names: [] };
    group.names.push(pool.name);
    groups.set(key, group);
  }
  if (!groups.size) return null;
  return {
    kind: 'lines',
    lines: [...groups.values()].map(({ line, names }) => ({
      ...line,
      help: line.help ?? [],
      pools: names.length === pools.length ? null : listed(names),
    })),
  };
}

function ruledTiers({ tiers }: RulesFacts) {
  return tiers.filter((tier) => tier.required > 0 || tier.max !== null);
}

function rosterSpots(facts: RulesFacts) {
  const { min, max } = facts.draftCount;
  const required = ruledTiers(facts).reduce(
    (sum, tier) => sum + tier.required,
    0,
  );
  const least = Math.max(min, required);
  return { required, least, optional: Math.max(0, max - least) };
}

function rosterView(facts: RulesFacts): RuleView {
  const { min, max } = facts.draftCount;
  const { least, optional } = rosterSpots(facts);
  return {
    kind: 'lines',
    lines: [
      {
        value: min === max ? `${min}` : `${min} to ${max}`,
        text: 'Pokémon',
        help: [],
        pools: null,
        spots: ruledTiers(facts).length
          ? undefined
          : { required: least, optional },
      },
    ],
  };
}

function tiersView(facts: RulesFacts): RuleView | null {
  const ruled = ruledTiers(facts);
  if (!ruled.length) return null;
  const { required, least, optional } = rosterSpots(facts);
  const free = least - required;
  const groups: RosterGroup[] = ruled.map((tier) => ({
    label: tier.name,
    required: tier.required,
    optional: 0,
    cap:
      tier.max === null || tier.max === tier.required
        ? null
        : `${tier.max} at most`,
  }));
  if (free || optional)
    groups.push({ label: 'Any Tier', required: free, optional, cap: null });
  return { kind: 'tiers', groups };
}

function isTimed(pool: RulesPool, { clock }: RulesFacts): boolean {
  return pool.sequentialTurns && pool.timed && clock.mode !== 'none';
}

function clockView(facts: RulesFacts): RuleView | null {
  const { mode, bank } = facts.clock;
  const bankHelp = [
    bank.perPick ? `${duration(bank.perPick)} back after each pick.` : '',
    bank.max === undefined ? '' : `${duration(bank.max)} at most.`,
    bank.turnLimit === undefined
      ? ''
      : `${duration(bank.turnLimit)} at most per turn.`,
  ].filter(Boolean);
  return poolLines(facts.pools, (pool) => {
    if (!pool.sequentialTurns) return null;
    if (!isTimed(pool, facts)) return { value: 'No timer', text: '' };
    if (mode === 'bank')
      return {
        value: duration(bank.start),
        text: 'for the whole draft',
        help: bankHelp,
      };
    return {
      value: duration(Math.max(MIN_TURN_SECONDS, pool.turnSeconds)),
      text: 'per pick',
    };
  });
}

function skipView(facts: RulesFacts): RuleView | null {
  if (!facts.pools.some((pool) => isTimed(pool, facts))) return null;
  const { mode, onTimeout, skipPenalty, penaltyWearsOff } = facts.clock;
  if (onTimeout === 'wait') return line('The draft waits when time runs out');
  const penalized = mode === 'turn' && skipPenalty !== 'none';
  return line(
    'Skipped picks go last in the round',
    penalized
      ? [
          PENALTY_NOTES[skipPenalty],
          penaltyWearsOff ? 'Each pick made in time takes a skip off.' : '',
        ].filter(Boolean)
      : [],
  );
}

function pauseView(facts: RulesFacts): RuleView | null {
  const { mode, start, end, timezone } = facts.clock.pauseHours;
  if (mode === 'off' || start === end) return null;
  if (mode === 'fixed' && !timezone) return null;
  if (!facts.pools.some((pool) => isTimed(pool, facts))) return null;
  const zone =
    mode === 'per-coach'
      ? 'local time'
      : (describeZone(timezone!).short ?? timezone!);
  return {
    kind: 'lines',
    lines: [
      {
        text: `Paused ${clockTime(start)} to ${clockTime(end)} ${zone}`,
        help: mode === 'per-coach' ? ["Uses each coach's own timezone."] : [],
        pools: null,
        pause: { start, end },
      },
    ],
  };
}

function forfeitView({ forfeit }: RulesFacts): RuleView | null {
  const parts = [
    forfeit.gameDiff ? plural(forfeit.gameDiff, 'game') : '',
    forfeit.pokemonDiff ? `${forfeit.pokemonDiff} Pokémon` : '',
  ].filter(Boolean);
  return parts.length
    ? line(`A forfeit loses by ${parts.join(' and ')}`)
    : null;
}

function tradesOpen({ teams, freeAgents }: RulesFacts['trades']): boolean {
  return teams || freeAgents;
}

function tradesView({ trades }: RulesFacts): RuleView {
  if (!tradesOpen(trades)) return lead('No trades');
  return {
    kind: 'swaps',
    swaps: [
      { to: 'Another team', allowed: trades.teams },
      { to: 'Undrafted', allowed: trades.freeAgents },
    ],
  };
}

function tradeApprovalView({ trades }: RulesFacts): RuleView | null {
  if (!tradesOpen(trades)) return null;
  return line(
    trades.by === 'organizers'
      ? 'Organizers approve every trade'
      : 'No organizer approval needed',
  );
}

function summaryOf(view: RuleView): string {
  switch (view.kind) {
    case 'lines':
      return view.lines
        .map((line) =>
          line.pools ? `${line.pools}: ${lineText(line)}` : lineText(line),
        )
        .join(', ');
    case 'tiers':
      return view.groups
        .map(({ label, required, cap }) =>
          [label, required || '', cap].filter(Boolean).join(' '),
        )
        .join(', ');
    case 'swaps':
      return view.swaps
        .map(({ to, allowed }) => `${to}: ${allowed ? 'yes' : 'no'}`)
        .join(', ');
    case 'points':
      return `${view.points.win} win, ${view.points.draw} draw, ${view.points.loss} loss`;
    case 'ties':
      return view.labels.join(', ');
    case 'prizes':
      return view.shares
        .map(({ place, percent }) => `${place} ${percent}%`)
        .join(', ');
  }
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

function listed(names: readonly string[]): string {
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(names);
}

function duration(seconds: number): string {
  const total = Math.max(1, Math.round(seconds / 60));
  const units = [
    { count: Math.floor(total / 1440), unit: 'day' },
    { count: Math.floor((total % 1440) / 60), unit: 'hour' },
    { count: total % 60, unit: 'minute' },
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
