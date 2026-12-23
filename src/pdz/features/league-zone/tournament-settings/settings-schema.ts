import { TierListMeta } from '@pdz/features/tier-lists/tier-list.model';
import { League } from '../league.interface';
import { discordInviteUrl } from '../league.util';

export type Tiebreaker =
  'headToHead' | 'gameDiff' | 'pokemonDiff' | 'strengthOfSchedule';

export const TIEBREAKER_OPTIONS: readonly {
  value: Tiebreaker;
  label: string;
  help: string;
}[] = [
  {
    value: 'headToHead',
    label: 'Head-to-Head',
    help: 'Points earned in matches between the tied teams.',
  },
  {
    value: 'gameDiff',
    label: 'Game Differential',
    help: 'Games won minus games lost.',
  },
  {
    value: 'pokemonDiff',
    label: 'Pokémon Differential',
    help: 'Pokémon left at the end of each game, plus or minus.',
  },
  {
    value: 'strengthOfSchedule',
    label: 'Strength of Schedule',
    help: 'Total points of every opponent faced.',
  },
];

export function defaultTiebreakers(diffMode: 'pokemon' | 'game'): Tiebreaker[] {
  return diffMode === 'game'
    ? ['gameDiff', 'pokemonDiff', 'headToHead']
    : ['pokemonDiff', 'gameDiff', 'headToHead'];
}

export function withEveryTiebreaker(order: Tiebreaker[]): Tiebreaker[] {
  return [
    ...order,
    ...TIEBREAKER_OPTIONS.map((option) => option.value).filter(
      (value) => !order.includes(value),
    ),
  ];
}

export type Lifecycle = League.TournamentLifecyclePhase;

export const LIFECYCLE_ORDER: readonly Lifecycle[] = [
  'setup',
  'signups',
  'roster-locked',
  'drafting',
  'matches',
  'completed',
];

export const LIFECYCLE_LABELS: Record<Lifecycle, string> = {
  setup: 'Setup',
  signups: 'Sign-Ups',
  'roster-locked': 'Roster Locked',
  drafting: 'Drafting',
  matches: 'Matches',
  completed: 'Completed',
};

export type SettingsSectionId =
  | 'general'
  | 'signup'
  | 'draft'
  | 'clock'
  | 'season'
  | 'standings'
  | 'notifications';

export type LockTrigger = 'draftStarted' | 'resultsIn';

export type LockFacts = Record<LockTrigger, boolean>;

export interface SectionLock {
  when: LockTrigger;
  reason: string;
  unlockTitle: string;
  unlockMessage: string;
  unlockedNote: string;
}

export interface SettingsSection {
  id: SettingsSectionId;
  label: string;
  lock?: SectionLock;
}

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: 'general', label: 'General' },
  { id: 'signup', label: 'Sign-Ups' },
  {
    id: 'draft',
    label: 'Draft Rules',
    lock: {
      when: 'draftStarted',
      reason:
        'Locked because the draft has started. Coaches drafted under these rules.',
      unlockTitle: 'Unlock Draft Rules?',
      unlockMessage:
        'Changes apply to every team as soon as you save. Costs, tiers and legality are recalculated from the current tier list, so a roster that was legal can stop being legal. Review every team after saving.',
      unlockedNote:
        'Unlocked. Changes apply to every team when you save, and the section locks again after.',
    },
  },
  { id: 'clock', label: 'Draft Clock' },
  { id: 'season', label: 'Season' },
  {
    id: 'standings',
    label: 'Standings',
    lock: {
      when: 'resultsIn',
      reason:
        'Locked because results are in. Coaches already see these standings.',
      unlockTitle: 'Unlock Standings?',
      unlockMessage:
        'Changing points, tiebreakers or forfeit scores re-ranks every team from the results already recorded. Coaches see the new order as soon as you save.',
      unlockedNote:
        'Unlocked. The standings are re-ranked when you save, and the section locks again after.',
    },
  },
  { id: 'notifications', label: 'Notifications' },
];

export function sectionById(id: SettingsSectionId): SettingsSection {
  return SETTINGS_SECTIONS.find((section) => section.id === id)!;
}

export interface TierRequirement {
  tierId: string;
  required: number;
  max: number | null;
}

export type SignUpQuestionType =
  'short' | 'long' | 'choice' | 'multi' | 'boolean';

export const SIGNUP_QUESTION_TYPE_OPTIONS: readonly ChoiceOption[] = [
  { value: 'short', label: 'Short Text' },
  { value: 'long', label: 'Long Text' },
  { value: 'choice', label: 'Pick One' },
  { value: 'multi', label: 'Pick Many' },
  { value: 'boolean', label: 'Yes / No' },
];

export type TournamentVisibility = 'public' | 'private';

export const VISIBILITY_NODE_ID = 'general.visibility';

export function reconcileSettings(next: SettingsValue): SettingsValue {
  if (next.completed || next.visibility !== 'private') return next;
  return {
    ...next,
    signUpAccess: next.signUpAccess === 'open' ? 'invite' : next.signUpAccess,
    advertised: false,
  };
}

export function canAdvertise(value: SettingsValue): boolean {
  return value.visibility === 'public' && value.signUpAccess === 'open';
}

export interface SignUpQuestionValue {
  id: string;
  label: string;
  help: string;
  type: SignUpQuestionType;
  options: string[];
  required: boolean;
  maxLength: number | null;
  dependsOnQuestionId: string | null;
  dependsOnEquals: string;
  archived: boolean;
}

export interface PrizeShare {
  place: number;
  percent: number;
}

export interface SettingsValue {
  name: string;
  description: string;
  logo: string | null;
  discord: string;
  platforms: string[];

  visibility: TournamentVisibility;
  advertised: boolean;
  signUpDeadline: string;
  signUpAccess: 'open' | 'invite' | 'closed';
  requireDiscord: boolean;
  signUpQuestions: SignUpQuestionValue[];
  maxTeamsEnabled: boolean;
  maxTeams: number;

  draftCountMin: number;
  draftCountMax: number;
  pointTotalEnabled: boolean;
  pointTotal: number;
  enforceBudget: boolean;
  tierRequirements: TierRequirement[];
  enforceTierLimits: boolean;
  tradePointLimitEnabled: boolean;
  tradePointLimit: number;

  clockMode: League.ClockMode;
  onTimeout: League.TimeoutAction;
  skipPenalty: League.SkipPenalty;
  penaltyWearsOff: boolean;
  bankStart: number;
  bankPerPick: number;
  bankMaxEnabled: boolean;
  bankMax: number;
  turnLimitEnabled: boolean;
  turnLimit: number;
  pauseMode: League.PauseMode;
  pauseStart: string;
  pauseEnd: string;
  pauseTimezone: string;

  draftStart: string;
  draftEnd: string;

  seasonStart: string;
  seasonEnd: string;
  diffMode: 'pokemon' | 'game';
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tiebreakers: Tiebreaker[];
  forfeitGameDiff: number;
  forfeitPokemonDiff: number;
  matchupChat: boolean;
  coachReporting: boolean;

  discordGuildId: string;
  discordCoachRoleId: string;
  discordAutoGrantCoachRole: boolean;
  discordSignUpChannelId: string;

  prizeSplit: PrizeShare[];

  completed: boolean;
}

export type OrderProgression = 'snake' | 'linear' | 'thuemorse';

export type PicksVisibleTo = 'everyone' | 'ownTeam';

export type DraftStatus = 'PRE_DRAFT' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';

export function draftNotStarted(status: DraftStatus): boolean {
  return status === 'PRE_DRAFT';
}

export type SignUpStatus =
  'approved' | 'pending' | 'waitlisted' | 'denied' | 'dropped';

export interface SignUpAnswerValue {
  questionId: string;
  label: string;
  values: string[];
}

export type SignUpSeat = { pool: string | null };

export type SignUpSeatChoice = {
  key: string;
  poolName: string | null;
  disabled: boolean;
};

export function signUpSeatChoices(
  pools: readonly DraftPoolValue[],
): SignUpSeatChoice[] {
  return pools.length
    ? pools.map((pool) => ({
        key: `team:${pool.slug}`,
        poolName: pool.name,
        disabled: poolClosedToNewTeams(pool),
      }))
    : [{ key: 'team:', poolName: null, disabled: false }];
}

export function poolClosedToNewTeams(pool: DraftPoolValue): boolean {
  return pool.sequentialTurns && !draftNotStarted(pool.status);
}

export function signUpChoiceKey(entry: SignUpValue): string {
  if (entry.seat) return `team:${entry.seat.pool ?? ''}`;
  return entry.status;
}

export function parseSignUpChoice(key: string): {
  status: SignUpStatus;
  seat: SignUpSeat | null;
} {
  if (key.startsWith('team:'))
    return { status: 'approved', seat: { pool: key.slice(5) || null } };
  return { status: key as SignUpStatus, seat: null };
}

export interface SignUpValue {
  id: string | null;
  applicationId: string;
  intent: 'team' | 'sub';
  seat?: SignUpSeat | null;
  answers: SignUpAnswerValue[];
  teamId: string | null;
  teamSlug: string | null;
  logo: string | null;
  status: SignUpStatus;
  departed: boolean;
  drop?: League.TeamDrop | null;
  background?: League.CoachBackground | null;
  dropReason?: string;
  teamName: string;
  coach: string;
  profileId?: string;
  showdownName: string;
  discordName: string;
  timezone: string;
  experience: string;
  signedUpAt: string;
  discordConnected: boolean;
  inDiscordServer: boolean;
  hasDiscordRole: boolean;
}

export interface DraftPoolValue {
  id: string;
  name: string;
  slug: string;
  channelId: string;
  status: DraftStatus;
  draftStart: string;
  draftEnd: string;
  orderProgression: OrderProgression;
  sequentialTurns: boolean;
  pickTimerEnabled: boolean;
  pickTimerMinutes: number;
  useRandomSeeding: boolean;
  orderRevealAt: string;
  orderDrawnAt: string | null;
  picksVisibleTo: PicksVisibleTo;
  allowDuplicates: boolean;
  allowRemovals: boolean;
  teams: string[];
}

export const POOL_DEFAULTS: Partial<DraftPoolValue> = {
  channelId: '',
  orderProgression: 'snake',
  picksVisibleTo: 'everyone',
  allowRemovals: false,
};

export type ValueBag = SettingsValue | DraftPoolValue;

type KeysOfType<V, T> = {
  [K in keyof V]: V[K] extends T ? K : never;
}[keyof V];

export type ChoiceOption = {
  value: string;
  label: string;
  help?: string;
  pickOrder?: OrderProgression;
  unavailable?: (tournament: SettingsValue) => boolean;
};

export type CustomSlot =
  | 'logo'
  | 'tier-requirements'
  | 'prize-split'
  | 'tiebreakers'
  | 'discord-link'
  | 'discord-channels'
  | 'discord-role'
  | 'invite-link'
  | 'signup-questions'
  | 'pool-window'
  | 'pool-order'
  | 'pool-channels';

export type ControlSpecFor<V> = {
  showWhen?: (value: V, tournament: SettingsValue) => boolean;
  fixed?: boolean;
  inline?: boolean;
} & (
  | {
      kind: 'text';
      key: KeysOfType<V, string>;
      label: string;
      placeholder?: string;
      hint?: string;
      maxLength?: number;
      required?: boolean;
    }
  | {
      kind: 'textarea';
      key: KeysOfType<V, string>;
      label: string;
      rows?: number;
    }
  | {
      kind: 'number';
      key: KeysOfType<V, number>;
      label: string;
      min?: number;
      max?: number;
      unit?: string;
    }
  | { kind: 'toggle'; key: KeysOfType<V, boolean>; label: string }
  | {
      kind: 'choice';
      key: KeysOfType<V, string>;
      label: string;
      options: readonly ChoiceOption[];
      as: 'radio' | 'select';
    }
  | {
      kind: 'multi';
      key: KeysOfType<V, string[]>;
      label: string;
      options: readonly ChoiceOption[];
    }
  | {
      kind: 'datetime';
      key: KeysOfType<V, string>;
      label: string;
      required?: boolean;
    }
  | {
      kind: 'time';
      key: KeysOfType<V, string>;
      label: string;
    }
  | {
      kind: 'duration';
      key: KeysOfType<V, number>;
      label: string;
      min?: number;
    }
  | {
      kind: 'custom';
      slot: CustomSlot;
      label?: string;
      keys: readonly (keyof V)[];
    }
);

export type AnyControlSpec = ControlSpecFor<SettingsValue & DraftPoolValue>;

export function controlVisible(
  control: AnyControlSpec,
  bag: ValueBag,
  tournament: SettingsValue,
): boolean {
  if (!control.showWhen) return true;
  return control.showWhen(bag as SettingsValue & DraftPoolValue, tournament);
}

export function controlKeys(control: AnyControlSpec): readonly string[] {
  return control.kind === 'custom'
    ? (control.keys as readonly string[])
    : [control.key as string];
}

export interface NodeFor<V> {
  id: string;
  title: string;
  hint?: string;
  help: string;
  advanced?: boolean;
  controls: readonly ControlSpecFor<V>[];
  showWhen?: (value: V, tournament?: SettingsValue) => boolean;
  validate?: (value: V) => string | null;
}

export interface SettingsNode extends NodeFor<SettingsValue> {
  section: SettingsSectionId;
  group?: string;
  requiresTierList?: boolean;
}

export const TIER_LIST_GATE_REASON =
  'Attach a tier list under Draft Rules first.';

export interface PoolNode extends NodeFor<DraftPoolValue> {
  span?: 'full';
}

export type AnyNode = NodeFor<SettingsValue & DraftPoolValue>;

export function nodeVisible(
  node: AnyNode,
  bag: ValueBag,
  tournament?: SettingsValue,
): boolean {
  if (!node.showWhen) return true;
  return node.showWhen(bag as SettingsValue & DraftPoolValue, tournament);
}

export function nodeError(node: AnyNode, bag: ValueBag): string | null {
  if (!node.validate) return null;
  return node.validate(bag as SettingsValue & DraftPoolValue);
}

export function nodeKeys(node: AnyNode): string[] {
  return node.controls.flatMap((control) => [
    ...controlKeys(control as AnyControlSpec),
  ]);
}

export interface TierSummary {
  id: string;
  name: string;
  cost: number | null;
  color: string;
}

export interface TierListState {
  name: string | null;
  slug: string | null;
  format: string;
  ruleset: string;
  pokemonCount: number;
  tiers: TierSummary[];
  source: 'template' | 'custom' | null;
  meta?: TierListMeta | null;
}

export interface ScheduleState {
  stageCount: number;
  roundCount: number;
  matchupCount: number;
  playedCount: number;
}

export interface RulesState {
  sectionCount: number;
  wordCount: number;
}

export interface ArtifactState {
  tierList: TierListState;
  schedule: ScheduleState;
  rules: RulesState;
}

export interface SettingsContext {
  value: SettingsValue;
  pools: DraftPoolValue[];
  signUps: SignUpValue[];
  unassigned: SignUpValue[];
  artifacts: ArtifactState;
  phase: Lifecycle;
}

const DRAFT_ORDERS: readonly ChoiceOption[] = [
  {
    value: 'snake',
    label: 'Snake',
    help: 'The order reverses every round.',
    pickOrder: 'snake',
  },
  {
    value: 'linear',
    label: 'Linear',
    help: 'Every round runs in the same order.',
    pickOrder: 'linear',
  },
  {
    value: 'thuemorse',
    label: 'Thue–Morse',
    help: 'The mathematically fairest order, so no team keeps an early edge.',
    pickOrder: 'thuemorse',
  },
];

const PICK_VISIBILITIES: readonly ChoiceOption[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'ownTeam', label: 'Own team only' },
];

const CLOCK_MODES: readonly ChoiceOption[] = [
  {
    value: 'turn',
    label: 'Turn Timer',
    help: 'Every turn gets the same time. Skips shorten it.',
  },
  {
    value: 'bank',
    label: 'Time Bank',
    help: 'Each team spends from one pool of time all draft.',
  },
  {
    value: 'none',
    label: 'No Timer',
    help: 'Teams take as long as they need.',
  },
];

const TIMEOUT_ACTIONS: readonly ChoiceOption[] = [
  {
    value: 'skip',
    label: 'Skip the Turn',
    help: 'The missed pick moves to the end of the round.',
  },
  {
    value: 'wait',
    label: 'Keep Waiting',
    help: 'The turn stays open until they pick or you skip it.',
  },
];

const SKIP_PENALTIES: readonly ChoiceOption[] = [
  { value: 'none', label: 'No Penalty' },
  { value: 'three-quarters', label: 'Cut by a Quarter' },
  { value: 'half', label: 'Cut in Half' },
];

const PAUSE_MODES: readonly ChoiceOption[] = [
  { value: 'off', label: 'Off' },
  {
    value: 'fixed',
    label: 'Same Hours for Everyone',
    help: 'Nobody picks during one shared window.',
  },
  {
    value: 'per-coach',
    label: 'Each Coach’s Night',
    help: "Each coach's timer pauses at night while others keep picking.",
  },
];

const TIMEZONES: readonly ChoiceOption[] = Intl.supportedValuesOf(
  'timeZone',
).map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }));

const DIFF_MODES: readonly ChoiceOption[] = [
  { value: 'pokemon', label: 'Pokémon Differential' },
  { value: 'game', label: 'Game Differential' },
];

const PLATFORMS: readonly ChoiceOption[] = [
  { value: 'showdown', label: 'Pokémon Showdown' },
  { value: 'champions', label: 'Pokémon Champions' },
  { value: 'scarlet-violet', label: 'Scarlet & Violet' },
  { value: 'sword-shield', label: 'Sword & Shield' },
  { value: 'other', label: 'Other Games' },
];

export const SETTINGS_NODES: readonly SettingsNode[] = [
  {
    id: 'general.name',
    section: 'general',
    title: 'Name & Description',
    help: 'Shown on the tournament page, league lists and Discord posts.',
    controls: [
      {
        kind: 'text',
        key: 'name',
        label: 'Tournament Name',
        maxLength: 120,
        required: true,
      },
      { kind: 'textarea', key: 'description', label: 'Description', rows: 3 },
    ],
  },
  {
    id: 'general.logo',
    section: 'general',
    title: 'Logo',
    help: 'Square images work best. Without one, the DraftZone logo shows.',
    controls: [
      {
        kind: 'custom',
        slot: 'logo',
        label: 'Tournament Logo',
        keys: ['logo'],
      },
    ],
  },
  {
    id: 'general.platforms',
    section: 'general',
    title: 'Played On',
    help: 'Shown to coaches looking for a league.',
    controls: [
      {
        kind: 'multi',
        key: 'platforms',
        label: 'Platforms',
        options: PLATFORMS,
      },
    ],
  },
  {
    id: 'general.discord',
    section: 'general',
    title: 'Discord Invite',
    help: 'Adds a Join Discord button to the tournament page.',
    controls: [
      {
        kind: 'text',
        key: 'discord',
        label: 'Invite Link',
        placeholder: 'https://discord.gg/…',
      },
    ],
    validate: (v) =>
      v.completed || !v.discord.trim() || discordInviteUrl(v.discord)
        ? null
        : 'Enter a Discord invite link.',
  },
  {
    id: VISIBILITY_NODE_ID,
    section: 'general',
    title: 'Visibility',
    help: 'Private tournaments are visible only to people you invite.',
    controls: [
      {
        kind: 'choice',
        key: 'visibility',
        label: 'Who Can See It',
        as: 'radio',
        options: [
          { value: 'public', label: 'Public', help: 'Anyone can spectate.' },
          {
            value: 'private',
            label: 'Private',
            help: 'Only members and people with the link.',
          },
        ],
      },
      {
        kind: 'toggle',
        key: 'advertised',
        label: 'Advertise on Find a League',
        showWhen: (_, tournament) =>
          !tournament.completed &&
          (tournament.advertised || canAdvertise(tournament)),
      },
      {
        kind: 'custom',
        slot: 'invite-link',
        keys: ['visibility'],
        showWhen: (v) => v.visibility === 'private',
      },
    ],
  },
  {
    id: 'general.prizes',
    section: 'general',
    title: 'Prize Split',
    help: "Each place's share of the prize pool. Leave empty for none.",
    controls: [{ kind: 'custom', slot: 'prize-split', keys: ['prizeSplit'] }],
    validate: (v) => {
      if (!v.prizeSplit.length) return null;
      const total = v.prizeSplit.reduce((sum, share) => sum + share.percent, 0);
      return total === 100 ? null : `Prize shares total ${total}%, not 100%.`;
    },
  },
  {
    id: 'signup.access',
    section: 'signup',
    title: 'Who Can Sign Up',
    help: 'Every applicant still waits for your approval on Sign-Ups.',
    controls: [
      {
        kind: 'choice',
        key: 'signUpAccess',
        label: 'Access',
        as: 'radio',
        options: [
          {
            value: 'open',
            label: 'Anyone can apply',
            unavailable: (v) => v.visibility === 'private',
          },
          { value: 'invite', label: 'Invite link only' },
          { value: 'closed', label: 'Closed' },
        ],
      },
      {
        kind: 'custom',
        slot: 'invite-link',
        keys: ['signUpAccess'],
        showWhen: (v) => v.visibility !== 'private',
      },
    ],
  },
  {
    id: 'signup.deadline',
    section: 'signup',
    title: 'Sign-Up Deadline',
    help: 'The form closes at this time, even while access is open.',
    controls: [
      {
        kind: 'datetime',
        key: 'signUpDeadline',
        label: 'Closes At',
        required: true,
      },
    ],
  },
  {
    id: 'signup.capacity',
    section: 'signup',
    title: 'Team Limit',
    help: 'Applicants past the limit can wait on a waitlist.',
    controls: [
      { kind: 'toggle', key: 'maxTeamsEnabled', label: 'Limit the roster' },
      {
        kind: 'number',
        key: 'maxTeams',
        label: 'Maximum Teams',
        min: 1,
        showWhen: (v) => v.maxTeamsEnabled,
      },
    ],
  },
  {
    id: 'signup.discord',
    section: 'signup',
    title: 'Discord Account',
    help: 'Lets the bot ping coaches and grant roles even after renames.',
    controls: [
      {
        kind: 'toggle',
        key: 'requireDiscord',
        label: 'Coaches must connect Discord to sign up',
      },
    ],
  },
  {
    id: 'signup.questions',
    section: 'signup',
    title: 'Extra Questions',
    advanced: true,
    help: 'Name, Showdown, Discord, timezone and team name are always asked.',
    controls: [
      { kind: 'custom', slot: 'signup-questions', keys: ['signUpQuestions'] },
    ],
  },
  {
    id: 'draft.tiers',
    section: 'draft',
    title: 'Tier List',
    help: 'Sets the format, legal Pokémon and costs. Required and Limit cap picks per tier.',
    controls: [
      { kind: 'custom', slot: 'tier-requirements', keys: ['tierRequirements'] },
      {
        kind: 'toggle',
        key: 'enforceTierLimits',
        label: 'Block picks that break Required or Limit',
        showWhen: (v) =>
          v.tierRequirements.some((req) => req.required > 0 || req.max != null),
      },
    ],
  },
  {
    id: 'draft.roster',
    section: 'draft',
    title: 'Roster Size & Budget',
    help: "With a budget, each Pokémon costs its tier's points.",
    controls: [
      {
        kind: 'number',
        key: 'draftCountMin',
        label: 'Minimum Roster',
        min: 1,
        inline: true,
      },
      {
        kind: 'number',
        key: 'draftCountMax',
        label: 'Maximum Roster',
        min: 1,
        inline: true,
      },
      {
        kind: 'toggle',
        key: 'pointTotalEnabled',
        label: 'Give each team a point budget',
      },
      {
        kind: 'number',
        key: 'pointTotal',
        label: 'Points per Team',
        min: 0,
        unit: 'points',
        showWhen: (v) => v.pointTotalEnabled,
      },
      {
        kind: 'toggle',
        key: 'enforceBudget',
        label: 'Block picks that go over budget',
        showWhen: (v) => v.pointTotalEnabled,
      },
    ],
    validate: (v) =>
      v.draftCountMin > v.draftCountMax
        ? 'Minimum roster size cannot exceed the maximum.'
        : null,
  },

  {
    id: 'clock.mode',
    section: 'clock',
    title: 'Clock',
    help: 'How long each team gets to pick.',
    controls: [
      {
        kind: 'choice',
        key: 'clockMode',
        label: 'Clock Type',
        options: CLOCK_MODES,
        as: 'radio',
        fixed: true,
      },
    ],
  },
  {
    id: 'clock.bank',
    section: 'clock',
    title: 'Time Bank',
    help: 'Picking fast saves time for later turns.',
    showWhen: (v) => v.clockMode === 'bank',
    controls: [
      {
        kind: 'duration',
        key: 'bankStart',
        label: 'Starting Bank',
        min: 60,
        fixed: true,
        inline: true,
      },
      {
        kind: 'duration',
        key: 'bankPerPick',
        label: 'Added Per Pick',
        inline: true,
      },
      {
        kind: 'toggle',
        key: 'bankMaxEnabled',
        label: 'Limit how big a bank can grow',
      },
      {
        kind: 'duration',
        key: 'bankMax',
        label: 'Largest Bank',
        min: 60,
        showWhen: (v) => v.bankMaxEnabled,
      },
      {
        kind: 'toggle',
        key: 'turnLimitEnabled',
        label: 'Limit how long one turn can take',
      },
      {
        kind: 'duration',
        key: 'turnLimit',
        label: 'Turn Limit',
        min: 60,
        showWhen: (v) => v.turnLimitEnabled,
      },
    ],
    validate: (v) => {
      if (v.bankStart < 60) return 'The starting bank needs at least a minute.';
      if (v.bankMaxEnabled && v.bankMax < v.bankStart)
        return "The largest bank can't be smaller than the starting bank.";
      if (v.turnLimitEnabled && v.turnLimit < 60)
        return 'The turn limit needs at least a minute.';
      return null;
    },
  },
  {
    id: 'clock.timeout',
    section: 'clock',
    title: 'When Time Runs Out',
    help: 'What happens when a team misses its deadline.',
    showWhen: (v) => v.clockMode !== 'none',
    controls: [
      {
        kind: 'choice',
        key: 'onTimeout',
        label: 'When Time Runs Out',
        options: TIMEOUT_ACTIONS,
        as: 'radio',
      },
    ],
  },
  {
    id: 'clock.penalty',
    section: 'clock',
    title: 'Skip Penalty',
    help: 'Shortens turns for teams the clock skips, never under a minute.',
    showWhen: (v) => v.clockMode === 'turn' && v.onTimeout === 'skip',
    controls: [
      {
        kind: 'choice',
        key: 'skipPenalty',
        label: 'Turn Length After Each Skip',
        options: SKIP_PENALTIES,
        as: 'radio',
      },
      {
        kind: 'toggle',
        key: 'penaltyWearsOff',
        label: 'Each pick made in time takes a skip off',
        showWhen: (v) => v.skipPenalty !== 'none',
      },
    ],
  },
  {
    id: 'clock.pauses',
    section: 'clock',
    title: 'Pause Hours',
    help: 'Turn clocks stop during these hours each day.',
    showWhen: (v) => v.clockMode !== 'none',
    controls: [
      {
        kind: 'choice',
        key: 'pauseMode',
        label: 'Pause',
        options: PAUSE_MODES,
        as: 'radio',
      },
      {
        kind: 'time',
        key: 'pauseStart',
        label: 'From',
        inline: true,
        showWhen: (v) => v.pauseMode !== 'off',
      },
      {
        kind: 'time',
        key: 'pauseEnd',
        label: 'Until',
        inline: true,
        showWhen: (v) => v.pauseMode !== 'off',
      },
      {
        kind: 'choice',
        key: 'pauseTimezone',
        label: 'Timezone',
        options: TIMEZONES,
        as: 'select',
        inline: true,
        showWhen: (v) => v.pauseMode === 'fixed',
      },
    ],
    validate: (v) =>
      v.pauseMode !== 'off' && v.pauseStart === v.pauseEnd
        ? 'Pause hours need different start and end times.'
        : null,
  },
  {
    id: 'season.window',
    section: 'season',
    title: 'Season Window',
    help: 'The standings go live when the season starts.',
    controls: [
      { kind: 'datetime', key: 'seasonStart', label: 'Season Starts' },
      { kind: 'datetime', key: 'seasonEnd', label: 'Season Ends' },
    ],
    validate: (v) =>
      v.seasonStart && v.seasonEnd && v.seasonEnd < v.seasonStart
        ? 'The season ends before it starts.'
        : null,
  },
  {
    id: 'season.reporting',
    section: 'season',
    title: 'Match Pages',
    help: 'Coach-submitted results count once an organizer approves them.',
    controls: [
      {
        kind: 'toggle',
        key: 'coachReporting',
        label: 'Coaches submit their own results',
      },
      { kind: 'toggle', key: 'matchupChat', label: 'Enable matchup chat' },
    ],
  },
  {
    id: 'draft.trades',
    section: 'draft',
    title: 'Trades',
    requiresTierList: true,
    help: 'Caps the trade points each team can spend all season.',
    controls: [
      {
        kind: 'toggle',
        key: 'tradePointLimitEnabled',
        label: 'Limit trade points',
      },
      {
        kind: 'number',
        key: 'tradePointLimit',
        label: 'Trade Point Limit',
        min: 0,
        unit: 'points',
        showWhen: (v) => v.tradePointLimitEnabled,
      },
    ],
  },

  {
    id: 'standings.points',
    section: 'standings',
    title: 'Points',
    help: 'Teams are ranked by points first.',
    controls: [
      {
        kind: 'number',
        key: 'pointsWin',
        label: 'Points for a Win',
        min: 0,
        max: 10,
        inline: true,
      },
      {
        kind: 'number',
        key: 'pointsDraw',
        label: 'Points for a Draw',
        min: 0,
        max: 10,
        inline: true,
      },
      {
        kind: 'number',
        key: 'pointsLoss',
        label: 'Points for a Loss',
        min: 0,
        max: 10,
        inline: true,
      },
    ],
    validate: (v) =>
      v.pointsLoss <= v.pointsDraw && v.pointsDraw <= v.pointsWin
        ? null
        : 'A loss cannot be worth more than a draw, or a draw more than a win.',
  },
  {
    id: 'standings.tiebreakers',
    section: 'standings',
    title: 'Differential & Tiebreakers',
    help: 'Teams level on points are split top to bottom.',
    controls: [
      {
        kind: 'choice',
        key: 'diffMode',
        label: 'Differential Shown per Round',
        options: DIFF_MODES,
        as: 'radio',
      },
      {
        kind: 'custom',
        slot: 'tiebreakers',
        label: 'Tiebreakers',
        keys: ['tiebreakers'],
      },
    ],
  },
  {
    id: 'standings.forfeits',
    section: 'standings',
    title: 'Forfeits',
    advanced: true,
    help: 'A forfeit counts as a win by this margin.',
    controls: [
      {
        kind: 'number',
        key: 'forfeitGameDiff',
        label: 'Game Differential',
        min: 0,
        inline: true,
      },
      {
        kind: 'number',
        key: 'forfeitPokemonDiff',
        label: 'Pokémon Differential',
        min: 0,
        inline: true,
      },
    ],
  },

  {
    id: 'notify.discord.server',
    section: 'notifications',
    group: 'Discord',
    title: 'Server',
    help: 'The DraftZone bot posts and pings in the server you link.',
    controls: [
      { kind: 'custom', slot: 'discord-link', keys: ['discordGuildId'] },
    ],
  },
  {
    id: 'notify.discord.signups',
    section: 'notifications',
    group: 'Discord',
    title: 'Sign-Up Posts',
    help: 'Each new application posts to this channel.',
    showWhen: (v) => !!v.discordGuildId,
    controls: [
      {
        kind: 'custom',
        slot: 'discord-channels',
        keys: ['discordSignUpChannelId'],
      },
    ],
  },
  {
    id: 'notify.discord.draft',
    section: 'notifications',
    group: 'Discord',
    title: 'Draft Posts',
    help: 'Picks post here, and the coach on the clock is pinged.',
    showWhen: (v) => !!v.discordGuildId,
    controls: [{ kind: 'custom', slot: 'pool-channels', keys: [] }],
  },
  {
    id: 'notify.discord.role',
    section: 'notifications',
    group: 'Discord',
    title: 'Coach Role',
    help: 'Gives approved coaches a role in your server.',
    showWhen: (v) => !!v.discordGuildId,
    controls: [
      {
        kind: 'custom',
        slot: 'discord-role',
        keys: ['discordCoachRoleId', 'discordAutoGrantCoachRole'],
      },
    ],
  },
];

export const POOL_NODES: readonly PoolNode[] = [
  {
    id: 'pool.name',
    title: 'Pool Name',
    help: 'Coaches see it only when there is more than one pool.',
    controls: [{ kind: 'text', key: 'name', label: 'Name', maxLength: 60 }],
  },
  {
    id: 'pool.window',
    title: 'Draft Window',
    help: 'Coaches see the opening time on the tournament page.',
    controls: [
      {
        kind: 'custom',
        slot: 'pool-window',
        keys: ['draftStart', 'draftEnd'],
      },
    ],
    validate: (pool) =>
      pool.draftStart && pool.draftEnd && pool.draftEnd < pool.draftStart
        ? 'This pool closes before it opens.'
        : null,
  },
  {
    id: 'pool.order',
    title: 'How Teams Pick',
    help: 'Sets who picks first in each round.',
    controls: [
      {
        kind: 'toggle',
        key: 'sequentialTurns',
        label: 'Teams take turns',
        fixed: true,
      },
      {
        kind: 'choice',
        key: 'orderProgression',
        label: 'Progression',
        options: DRAFT_ORDERS,
        as: 'radio',
        fixed: true,
        showWhen: (pool) => pool.sequentialTurns,
      },
      {
        kind: 'toggle',
        key: 'allowDuplicates',
        label: 'Let more than one team draft the same Pokémon',
        fixed: true,
      },
      {
        kind: 'toggle',
        key: 'allowRemovals',
        label: 'Coaches can take back a pick on their turn',
        showWhen: (pool) => pool.sequentialTurns,
      },
    ],
  },
  {
    id: 'pool.timer',
    title: 'Pick Timer',
    help: 'Turn it off to draft this pool without a clock.',
    showWhen: (pool, tournament) =>
      pool.sequentialTurns && tournament?.clockMode !== 'none',
    controls: [
      { kind: 'toggle', key: 'pickTimerEnabled', label: 'Time each pick' },
      {
        kind: 'number',
        key: 'pickTimerMinutes',
        label: 'Minutes per Pick',
        min: 1,
        unit: 'min',
        fixed: true,
        showWhen: (pool, tournament) =>
          pool.pickTimerEnabled && tournament.clockMode === 'turn',
      },
    ],
  },
  {
    id: 'pool.teams',
    title: 'Teams & Pick Order',
    span: 'full',
    help: 'Drag to set the order, or shuffle it when the draft opens.',
    controls: [
      {
        kind: 'custom',
        slot: 'pool-order',
        keys: ['teams', 'useRandomSeeding'],
      },
    ],
  },
  {
    id: 'pool.reveal',
    title: 'Order Reveal',
    help: 'Leave empty to draw the order when the draft starts.',
    showWhen: (pool) =>
      pool.sequentialTurns &&
      pool.useRandomSeeding &&
      !pool.orderDrawnAt &&
      draftNotStarted(pool.status),
    controls: [{ kind: 'datetime', key: 'orderRevealAt', label: 'Reveal At' }],
    validate: (pool) =>
      pool.orderRevealAt &&
      pool.draftStart &&
      pool.orderRevealAt > pool.draftStart
        ? 'The order would be revealed after drafting opens.'
        : null,
  },
  {
    id: 'pool.access',
    title: 'Hidden Picks',
    advanced: true,
    help: 'Organizers always see every pick.',
    controls: [
      {
        kind: 'choice',
        key: 'picksVisibleTo',
        label: 'Who Sees Picks',
        options: PICK_VISIBILITIES,
        as: 'radio',
      },
    ],
  },
];

export function nodesForSection(section: SettingsSectionId): SettingsNode[] {
  return SETTINGS_NODES.filter((node) => node.section === section);
}

export function sectionLock(
  section: SettingsSection,
  facts: LockFacts,
): SectionLock | null {
  if (!section.lock) return null;
  return facts[section.lock.when] ? section.lock : null;
}

export function sectionKeys(section: SettingsSectionId): string[] {
  return nodesForSection(section).flatMap((node) => nodeKeys(node as AnyNode));
}
export type SettingsAnchor =
  SettingsSectionId | 'pools' | 'organizers' | 'completion' | 'delete';

export type NextStepTarget =
  | { kind: 'settings'; anchor: SettingsAnchor }
  | { kind: 'page'; path: string[] }
  | { kind: 'phase'; action: 'open-signups' | 'lock-roster' };

export interface NextStep {
  id: string;
  icon: string;
  label: string;
  detail: string;
  action: string;
  target: NextStepTarget;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

const TIER_LIST_STEP: NextStep = {
  id: 'tier-list',
  icon: 'format_list_numbered',
  label: 'Attach a tier list',
  detail:
    'It sets the format and what every Pokémon costs. Coaches check it before they sign up.',
  action: 'Choose Tier List',
  target: { kind: 'settings', anchor: 'draft' },
};

export function nextSteps(context: SettingsContext): NextStep[] {
  const { value, pools, signUps, unassigned, artifacts, phase } = context;
  const steps: NextStep[] = [];
  const hasTierList = artifacts.tierList.name !== null;

  if (phase === 'setup') {
    if (!hasTierList) steps.push(TIER_LIST_STEP);
    steps.push({
      id: 'open-signups',
      icon: 'how_to_reg',
      label: 'Open sign-ups',
      detail:
        'Sign-ups are closed. Pick when they close and let coaches apply.',
      action: 'Open Sign-Ups',
      target: { kind: 'phase', action: 'open-signups' },
    });
    return steps;
  }

  const unscheduled = pools.filter((pool) => !pool.draftStart.trim());
  const draftWindowStep: NextStep = {
    id: 'draft-window',
    icon: 'event',
    label:
      pools.length === 1
        ? 'Schedule the draft'
        : `Schedule ${plural(unscheduled.length, 'pool', 'pools')}`,
    detail: 'Coaches see when their draft opens on the tournament page.',
    action: 'Set Draft Window',
    target: { kind: 'settings', anchor: 'pools' },
  };
  const scheduleStep: NextStep = {
    id: 'schedule',
    icon: 'calendar_month',
    label: 'Build the schedule',
    detail: 'Add stages and rounds so teams know who they play.',
    action: 'Open Schedule',
    target: { kind: 'page', path: ['schedule'] },
  };

  if (phase === 'signups') {
    if (!hasTierList) steps.push(TIER_LIST_STEP);
    const pending = signUps.filter(
      (entry) => entry.status === 'pending',
    ).length;
    if (pending) {
      steps.push({
        id: 'review',
        icon: 'person_search',
        label: `Review ${plural(pending, 'sign-up', 'sign-ups')}`,
        detail:
          'Add each coach to a pool, add them as a sub, or turn them down.',
        action: 'Review',
        target: { kind: 'page', path: ['sign-ups'] },
      });
    }
    if (!pools.length) {
      steps.push({
        id: 'pool',
        icon: 'add',
        label: 'Create a draft pool',
        detail:
          'Teams draft inside a pool. It holds the turn order, timer and draft window.',
        action: 'Create Pool',
        target: { kind: 'settings', anchor: 'pools' },
      });
    } else {
      if (unassigned.length) {
        steps.push({
          id: 'unassigned',
          icon: 'group_add',
          label: `Place ${plural(unassigned.length, 'team', 'teams')} in a pool`,
          detail: 'Approved teams draft only once they are in a pool.',
          action: 'Assign Teams',
          target: { kind: 'settings', anchor: 'pools' },
        });
      }
      if (unscheduled.length) steps.push(draftWindowStep);
      if (hasTierList && !pending && !unassigned.length) {
        steps.push({
          id: 'lock-roster',
          icon: 'lock',
          label: 'Lock the roster',
          detail: 'Fixes the teams. Later sign-ups join as substitutes.',
          action: 'Lock Roster',
          target: { kind: 'phase', action: 'lock-roster' },
        });
      }
    }
    return steps;
  }

  if (phase === 'roster-locked') {
    if (unscheduled.length) steps.push(draftWindowStep);
    if (!artifacts.schedule.matchupCount) steps.push(scheduleStep);
    return steps;
  }

  if (phase === 'drafting') {
    if (!artifacts.schedule.matchupCount) steps.push(scheduleStep);
    if (!value.seasonStart.trim()) {
      steps.push({
        id: 'season-start',
        icon: 'event',
        label: 'Set when the season starts',
        detail: 'Coaches see when matches begin.',
        action: 'Set Season Dates',
        target: { kind: 'settings', anchor: 'season' },
      });
    }
    return steps;
  }

  const allPlayed =
    artifacts.schedule.matchupCount > 0 &&
    artifacts.schedule.playedCount >= artifacts.schedule.matchupCount;
  if (phase === 'matches' && allPlayed) {
    steps.push({
      id: 'complete',
      icon: 'emoji_events',
      label: 'Close out the season',
      detail:
        'Every match has a result. Review the final placements and add the champions to the Hall of Fame.',
      action: 'Review Final Results',
      target: { kind: 'page', path: ['final-results'] },
    });
  }

  return steps;
}

export interface NodeIssue {
  nodeId: string;
  poolId: string | null;
  message: string;
}

export function settingsErrors(value: SettingsValue): NodeIssue[] {
  return SETTINGS_NODES.flatMap((node) => {
    if (!nodeVisible(node as AnyNode, value)) return [];
    const message = nodeError(node as AnyNode, value);
    return message ? [{ nodeId: node.id, poolId: null, message }] : [];
  });
}

export function poolErrors(pool: DraftPoolValue): NodeIssue[] {
  return POOL_NODES.flatMap((node) => {
    if (!nodeVisible(node as AnyNode, pool)) return [];
    const message = nodeError(node as AnyNode, pool);
    return message ? [{ nodeId: node.id, poolId: pool.id, message }] : [];
  });
}
