import { League } from '@pdz/features/league-zone/league.interface';
import { OrderProgression } from '@pdz/features/league-zone/tournament-settings/settings-schema';

export type RuleTopic =
  'draft' | 'trades' | 'battles' | 'bans' | 'standings' | 'prizes';

export type RuleSection = League.RuleSection & { topic?: RuleTopic };

export type RulesPool = {
  name: string;
  sequentialTurns: boolean;
  orderProgression: OrderProgression;
  timed: boolean;
  timerLength: number | null;
  allowDuplicates: boolean;
};

export type RulesSettings = {
  format: string | null;
  ruleset: string | null;
  draftCount: { min: number; max: number };
  pointTotal: number | null;
  tiers: { name: string; required: number; max: number | null }[];
  pools: RulesPool[];
  draftClock: {
    mode: League.ClockMode;
    skipPenalty: League.SkipPenalty;
    penaltyWearsOff: boolean;
    pauseHours: League.PauseHours;
    bank: {
      start: number;
      perPick: number;
      max?: number;
      turnLimit?: number;
    };
  };
  tradePointLimit: number | null;
  tradeDeadline: { round: string; closes: string } | null;
  forfeit: { gameDiff: number; pokemonDiff: number };
  standings: {
    points: { win: number; draw: number; loss: number };
    tiebreakers: string[];
  } | null;
  prizeSplit: { place: number; percent: number }[];
};
