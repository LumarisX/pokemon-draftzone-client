import { RulesFacts, RulesPool } from './rules.types';

const POOL: RulesPool = {
  name: 'Main',
  sequentialTurns: true,
  orderProgression: 'snake',
  timed: true,
  turnSeconds: 4 * 3600,
  allowDuplicates: false,
  allowRemovals: false,
  hiddenPicks: false,
};

export const TYPICAL_RULES: RulesFacts = {
  format: 'Singles',
  ruleset: 'Gen 9 National Dex',
  tierList: 'Season 5 Tier List',
  platforms: ['Pokémon Showdown'],
  draftCount: { min: 10, max: 12 },
  pointTotal: 100,
  enforceBudget: true,
  enforceTierLimits: true,
  tiers: [],
  pools: [POOL],
  clock: {
    mode: 'turn',
    onTimeout: 'skip',
    skipPenalty: 'half',
    penaltyWearsOff: true,
    pauseHours: {
      mode: 'fixed',
      start: '23:00',
      end: '08:00',
      timezone: 'America/New_York',
    },
    bank: { start: 6 * 3600, perPick: 0 },
  },
  matchDeadline: { round: 'Round 4', closes: '2027-02-14T04:00:00.000Z' },
  coachReporting: true,
  opponentApproval: true,
  requireReplays: true,
  forfeit: { gameDiff: 1, pokemonDiff: 3 },
  standings: {
    points: { win: 3, draw: 1, loss: 0 },
    tiebreakers: ['pokemonDiff', 'gameDiff', 'headToHead'],
  },
  trades: {
    teams: true,
    freeAgents: true,
    by: 'organizers',
    limit: 6,
    deadline: { round: 'Round 4', closes: '2027-02-14T04:00:00.000Z' },
  },
  prizeSplit: [
    { place: 1, percent: 60 },
    { place: 2, percent: 30 },
    { place: 3, percent: 10 },
  ],
};

export const POOLED_RULES: RulesFacts = {
  ...TYPICAL_RULES,
  pools: [
    { ...POOL, name: 'Attack' },
    { ...POOL, name: 'Defense' },
    {
      ...POOL,
      name: 'Speed',
      orderProgression: 'thuemorse',
      hiddenPicks: true,
    },
  ],
};

export const RELAXED_RULES: RulesFacts = {
  ...TYPICAL_RULES,
  platforms: [],
  clock: { ...TYPICAL_RULES.clock, mode: 'none' },
  matchDeadline: null,
  coachReporting: false,
  requireReplays: false,
  forfeit: { gameDiff: 0, pokemonDiff: 0 },
  standings: null,
  trades: {
    teams: false,
    freeAgents: false,
    by: 'organizers',
    limit: null,
    deadline: null,
  },
  prizeSplit: [],
};
