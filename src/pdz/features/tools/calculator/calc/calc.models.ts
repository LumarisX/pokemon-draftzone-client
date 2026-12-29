import type { StatsTable } from '@pdz/sets';

export type SideIndex = 0 | 1;

export type StatusId = '' | 'brn' | 'par' | 'psn' | 'tox' | 'slp' | 'frz';

export type DamageCategory = 'Physical' | 'Special';

export type BoostId = 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export interface CalcMove {
  readonly id: string | null;
  readonly crit: boolean;
  readonly zMove: boolean;
  readonly hits: number | null;
  readonly power: number | null;
  readonly type: string | null;
  readonly category: DamageCategory | null;
}

export interface CalcPokemon {
  readonly id: string;
  readonly level: number;
  readonly gender: '' | 'M' | 'F';
  readonly nature: string;
  readonly points: StatsTable;
  readonly ivs: StatsTable;
  readonly ability: string;
  readonly item: string | null;
  readonly teraType: string;
  readonly terastallized: boolean;
  readonly happiness: number;
  readonly hp: number | null;
  readonly status: StatusId;
  readonly toxicTurns: number;
  readonly boosts: Readonly<Record<BoostId, number>>;
  readonly moves: readonly CalcMove[];
  readonly types: readonly string[] | null;
  readonly baseStats: Partial<StatsTable>;
  readonly fallenAllies: number;
  readonly flashFire: boolean;
  readonly charged: boolean;
  readonly slowStart: boolean;
  readonly justSwitchedIn: boolean;
}

export interface CalcSide {
  readonly reflect: boolean;
  readonly lightScreen: boolean;
  readonly auroraVeil: boolean;
  readonly tailwind: boolean;
  readonly stealthRock: boolean;
  readonly spikes: number;
  readonly helpingHand: boolean;
  readonly substitute: boolean;
  readonly allyAbility: string;
}

export interface CalcField {
  readonly doubles: boolean;
  readonly weather: string;
  readonly terrain: string;
  readonly rooms: readonly string[];
}

export interface CalcState {
  readonly ruleset: string;
  readonly pokemon: readonly [CalcPokemon | null, CalcPokemon | null];
  readonly sides: readonly [CalcSide, CalcSide];
  readonly field: CalcField;
}

export interface MoveRef {
  readonly side: SideIndex;
  readonly slot: number;
}

export interface CalcHit {
  readonly kind: 'hit';
  readonly name: string;
  readonly type: string;
  readonly min: number;
  readonly max: number;
  readonly percent: string;
  readonly maxPercent: number;
  readonly ko: string;
  readonly kills: boolean;
}

export interface CalcRefusal {
  readonly kind: 'refused';
  readonly name: string;
  readonly type: string;
  readonly reason: string;
}

export type CalcAnswer = CalcHit | CalcRefusal;

export interface CalcDetail {
  readonly text: string;
  readonly rolls: readonly number[];
}

export const MOVE_SLOTS = 4;

export const EMPTY_MOVE: CalcMove = {
  id: null,
  crit: false,
  zMove: false,
  hits: null,
  power: null,
  type: null,
  category: null,
};

export const NO_BOOSTS: CalcPokemon['boosts'] = {
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
};

export const EMPTY_SIDE: CalcSide = {
  reflect: false,
  lightScreen: false,
  auroraVeil: false,
  tailwind: false,
  stealthRock: false,
  spikes: 0,
  helpingHand: false,
  substitute: false,
  allyAbility: '',
};

export const EMPTY_FIELD: CalcField = {
  doubles: false,
  weather: '',
  terrain: '',
  rooms: [],
};

export function emptyState(ruleset: string): CalcState {
  return {
    ruleset,
    pokemon: [null, null],
    sides: [EMPTY_SIDE, EMPTY_SIDE],
    field: EMPTY_FIELD,
  };
}

export function otherSide(side: SideIndex): SideIndex {
  return side === 0 ? 1 : 0;
}
