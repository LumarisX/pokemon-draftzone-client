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

export type SettingsLockId = 'tierList' | 'roster' | 'trades' | 'standings';

export interface SettingsLock {
  section: 'draft' | 'standings';
  label: string;
  unlockTitle: string;
  unlockMessage: string;
  nodes: readonly string[];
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

const APPLIES_TO_EVERY_TEAM =
  'Changes apply to every team as soon as you save.';

const ROSTERS_CAN_BREAK = 'A roster that was legal can stop being legal.';

export const SETTINGS_LOCKS: Record<SettingsLockId, SettingsLock> = {
  tierList: {
    section: 'draft',
    label: 'Unlock Tier List',
    unlockTitle: 'Unlock the Tier List?',
    unlockMessage: `A new list or version applies to every team right away. ${ROSTERS_CAN_BREAK}`,
    nodes: [],
  },
  roster: {
    section: 'draft',
    label: 'Unlock Roster',
    unlockTitle: 'Unlock Roster Rules?',
    unlockMessage: `${APPLIES_TO_EVERY_TEAM} ${ROSTERS_CAN_BREAK}`,
    nodes: ['draft.tiers', 'draft.roster'],
  },
  trades: {
    section: 'draft',
    label: 'Unlock Trades',
    unlockTitle: 'Unlock Trade Rules?',
    unlockMessage: APPLIES_TO_EVERY_TEAM,
    nodes: ['draft.trades'],
  },
  standings: {
    section: 'standings',
    label: 'Unlock Standings',
    unlockTitle: 'Unlock Standings?',
    unlockMessage:
      'Every team is ranked again from the results already recorded. Coaches see the new order as soon as you save.',
    nodes: ['standings.points', 'standings.tiebreakers', 'standings.forfeits'],
  },
};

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

export function questionError(question: SignUpQuestionValue): string | null {
  if (question.archived) return null;
  if (!question.label.trim()) return 'Write the question.';
  const picks = question.type === 'choice' || question.type === 'multi';
  return picks && question.options.length < 2
    ? 'Add at least two options.'
    : null;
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
  teamTrades: boolean;
  freeAgents: boolean;
  tradesBy: League.TradeApprover;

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
  autoStartDrafts: boolean;

  seasonStart: string;
  autoStartRounds: boolean;
  startRoundsEarly: boolean;
  diffMode: 'pokemon' | 'game';
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  tiebreakers: Tiebreaker[];
  forfeitGameDiff: number;
  forfeitPokemonDiff: number;
  matchupChat: boolean;
  coachReporting: boolean;
  opponentApproval: boolean;
  requireReplays: boolean;

  discordGuildId: string;
  discordCoachRoleId: string;
  discordAutoGrantCoachRole: boolean;
  discordSignUpChannelId: string;
  discordResultsChannelId: string;
  discordTradesChannelId: string;
  discordRoundsChannelId: string;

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

export type ChoiceOption = { value: string; label: string };

export interface NodeFor<V> {
  id: string;
  keys: readonly (keyof V)[];
  showWhen?: (value: V) => boolean;
  validate?: (value: V) => string | null;
}

export interface SettingsNode extends NodeFor<SettingsValue> {
  section: SettingsSectionId;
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

export const TIMEZONES: readonly ChoiceOption[] = Intl.supportedValuesOf(
  'timeZone',
).map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }));

export const PLATFORMS: readonly ChoiceOption[] = [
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
    keys: ['name', 'description'],
    validate: (v) => (v.name.trim() ? null : 'Enter a name.'),
  },
  { id: 'general.logo', section: 'general', keys: ['logo'] },
  { id: 'general.platforms', section: 'general', keys: ['platforms'] },
  {
    id: 'general.discord',
    section: 'general',
    keys: ['discord'],
    validate: (v) =>
      !v.discord.trim() || discordInviteUrl(v.discord)
        ? null
        : 'Enter a Discord invite link.',
  },
  {
    id: 'general.visibility',
    section: 'general',
    keys: ['visibility', 'advertised'],
  },
  {
    id: 'general.prizes',
    section: 'general',
    keys: ['prizeSplit'],
    validate: (v) => {
      if (!v.prizeSplit.length) return null;
      const total = v.prizeSplit.reduce((sum, share) => sum + share.percent, 0);
      return total === 100 ? null : `Prize shares total ${total}%, not 100%.`;
    },
  },
  { id: 'signup.access', section: 'signup', keys: ['signUpAccess'] },
  { id: 'signup.deadline', section: 'signup', keys: ['signUpDeadline'] },
  {
    id: 'signup.capacity',
    section: 'signup',
    keys: ['maxTeamsEnabled', 'maxTeams'],
  },
  { id: 'signup.discord', section: 'signup', keys: ['requireDiscord'] },
  {
    id: 'signup.questions',
    section: 'signup',
    keys: ['signUpQuestions'],
    validate: (v) =>
      v.signUpQuestions.some(questionError) ? 'Finish your questions.' : null,
  },
  {
    id: 'draft.tiers',
    section: 'draft',
    keys: ['tierRequirements', 'enforceTierLimits'],
  },
  {
    id: 'draft.roster',
    section: 'draft',
    keys: [
      'draftCountMin',
      'draftCountMax',
      'pointTotalEnabled',
      'pointTotal',
      'enforceBudget',
    ],
    validate: (v) =>
      v.draftCountMin > v.draftCountMax
        ? 'Minimum roster size cannot exceed the maximum.'
        : null,
  },
  {
    id: 'draft.trades',
    section: 'draft',
    keys: [
      'teamTrades',
      'freeAgents',
      'tradesBy',
      'tradePointLimitEnabled',
      'tradePointLimit',
    ],
  },
  { id: 'clock.mode', section: 'clock', keys: ['clockMode'] },
  {
    id: 'clock.bank',
    section: 'clock',
    keys: [
      'bankStart',
      'bankPerPick',
      'bankMaxEnabled',
      'bankMax',
      'turnLimitEnabled',
      'turnLimit',
    ],
    showWhen: (v) => v.clockMode === 'bank',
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
    keys: ['onTimeout', 'skipPenalty', 'penaltyWearsOff'],
  },
  {
    id: 'clock.pauses',
    section: 'clock',
    keys: ['pauseMode', 'pauseStart', 'pauseEnd', 'pauseTimezone'],
    showWhen: (v) => v.clockMode !== 'none',
    validate: (v) =>
      v.pauseMode !== 'off' && v.pauseStart === v.pauseEnd
        ? 'Pause hours need different start and end times.'
        : null,
  },
  { id: 'draft.autoStart', section: 'clock', keys: ['autoStartDrafts'] },
  { id: 'season.window', section: 'season', keys: ['seasonStart'] },
  {
    id: 'season.autoStart',
    section: 'season',
    keys: ['autoStartRounds', 'startRoundsEarly'],
  },
  {
    id: 'season.reporting',
    section: 'season',
    keys: [
      'coachReporting',
      'opponentApproval',
      'requireReplays',
      'matchupChat',
    ],
  },
  {
    id: 'standings.points',
    section: 'standings',
    keys: ['pointsWin', 'pointsDraw', 'pointsLoss'],
    validate: (v) =>
      v.pointsLoss <= v.pointsDraw && v.pointsDraw <= v.pointsWin
        ? null
        : 'A loss cannot be worth more than a draw, or a draw more than a win.',
  },
  {
    id: 'standings.tiebreakers',
    section: 'standings',
    keys: ['diffMode', 'tiebreakers'],
  },
  {
    id: 'standings.forfeits',
    section: 'standings',
    keys: ['forfeitGameDiff', 'forfeitPokemonDiff'],
  },
  {
    id: 'notify.discord',
    section: 'notifications',
    keys: [
      'discordGuildId',
      'discordSignUpChannelId',
      'discordResultsChannelId',
      'discordTradesChannelId',
      'discordRoundsChannelId',
      'discordCoachRoleId',
      'discordAutoGrantCoachRole',
    ],
  },
];

const POOL_NODES: readonly NodeFor<DraftPoolValue>[] = [
  {
    id: 'pool.window',
    keys: ['draftStart', 'draftEnd'],
    validate: (pool) =>
      pool.draftStart && pool.draftEnd && pool.draftEnd < pool.draftStart
        ? 'This pool closes before it opens.'
        : null,
  },
  {
    id: 'pool.reveal',
    keys: ['orderRevealAt'],
    showWhen: canRevealOrder,
    validate: (pool) =>
      pool.orderRevealAt &&
      pool.draftStart &&
      pool.orderRevealAt > pool.draftStart
        ? 'The order would be revealed after drafting opens.'
        : null,
  },
];

export function canRevealOrder(pool: DraftPoolValue): boolean {
  return (
    pool.sequentialTurns &&
    pool.useRandomSeeding &&
    !pool.orderDrawnAt &&
    draftNotStarted(pool.status)
  );
}

export function sectionLock(
  section: SettingsSection,
  facts: LockFacts,
): SectionLock | null {
  if (!section.lock) return null;
  return facts[section.lock.when] ? section.lock : null;
}

export type SettingsAnchor =
  SettingsSectionId | 'pools' | 'dates' | 'organizers' | 'completion' | 'delete';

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
    target: { kind: 'settings', anchor: 'dates' },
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
        action: 'Set Season Start',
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

function nodeIssues<V>(
  nodes: readonly NodeFor<V>[],
  value: V,
  poolId: string | null,
): NodeIssue[] {
  return nodes.flatMap(({ id, showWhen, validate }) => {
    if (showWhen && !showWhen(value)) return [];
    const message = validate?.(value);
    return message ? [{ nodeId: id, poolId, message }] : [];
  });
}

export function settingsErrors(value: SettingsValue): NodeIssue[] {
  return value.completed ? [] : nodeIssues(SETTINGS_NODES, value, null);
}

export function poolErrors(pool: DraftPoolValue): NodeIssue[] {
  return nodeIssues(POOL_NODES, pool, pool.id);
}

export function lockKeys(id: SettingsLockId): string[] {
  return SETTINGS_NODES.filter((node) =>
    SETTINGS_LOCKS[id].nodes.includes(node.id),
  ).flatMap(({ keys }) => keys);
}
