import { League } from '@pdz/features/league-zone/league.interface';
import { OrderProgression } from '@pdz/features/league-zone/tournament-settings/settings-schema';

export type RulesPool = {
  name: string;
  sequentialTurns: boolean;
  orderProgression: OrderProgression;
  timed: boolean;
  turnSeconds: number;
  allowDuplicates: boolean;
  allowRemovals: boolean;
  hiddenPicks: boolean;
};

export type RoundDeadline = { round: string; closes: string };

export type RulesFacts = {
  format: string | null;
  ruleset: string | null;
  tierList: string | null;
  platforms: string[];
  draftCount: { min: number; max: number };
  pointTotal: number | null;
  enforceBudget: boolean;
  enforceTierLimits: boolean;
  tiers: { name: string; required: number; max: number | null }[];
  pools: RulesPool[];
  clock: {
    mode: League.ClockMode;
    onTimeout: League.TimeoutAction;
    skipPenalty: League.SkipPenalty;
    penaltyWearsOff: boolean;
    pauseHours: League.PauseHours;
    bank: League.BankRules;
  };
  matchDeadline: RoundDeadline | null;
  coachReporting: boolean;
  opponentApproval: boolean;
  requireReplays: boolean;
  forfeit: { gameDiff: number; pokemonDiff: number };
  standings: {
    points: { win: number; draw: number; loss: number };
    tiebreakers: League.Tiebreaker[];
  } | null;
  trades: {
    teams: boolean;
    freeAgents: boolean;
    by: 'organizers' | 'coaches';
    limit: number | null;
    deadline: RoundDeadline | null;
  };
  prizeSplit: { place: number; percent: number }[];
};

export type RulesContent = {
  shown: Partial<Record<string, boolean>>;
  sections: League.RuleSection[];
};

export type RulesPage = RulesContent & { facts: RulesFacts };

export type RuleLine = {
  value?: string;
  text: string;
  pools: string | null;
  help: string[];
  spots?: { required: number; optional: number };
  progression?: OrderProgression;
  pause?: { start: string; end: string };
};

export type RosterGroup = {
  label: string;
  required: number;
  optional: number;
  cap: string | null;
};

export type PrizeStep = {
  place: string;
  percent: number;
  order: number;
  height: number;
};

export type RuleSwap = { to: string; allowed: boolean };

export type RuleView =
  | { kind: 'lines'; lines: RuleLine[] }
  | { kind: 'tiers'; groups: RosterGroup[] }
  | { kind: 'swaps'; swaps: RuleSwap[] }
  | { kind: 'points'; points: { win: number; draw: number; loss: number } }
  | { kind: 'ties'; labels: string[] }
  | { kind: 'prizes'; shares: PrizeStep[] };

export type RuleItem = {
  id: string;
  topic: League.RuleTopic;
  label: string;
  optional: boolean;
  shown: boolean;
  summary: string;
  view: RuleView;
};
