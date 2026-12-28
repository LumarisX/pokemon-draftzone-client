import type {
  LegalityIssue,
  PokemonSet,
  StatsTable,
  StatSystemId,
} from '@pdz/sets';

export interface TeambuilderItem {
  readonly id: string;
  readonly pngId: string;
  readonly name: string;
  readonly desc: string;
  readonly tags: string[];
}

export interface StatRules {
  readonly id: StatSystemId;
  readonly label: string;
  readonly pointLabel: string;
  readonly field: 'evs' | 'sps';
  readonly perStatMax: number;
  readonly total: number;
  readonly usableTotal: number;
  readonly granularity: number;
  readonly usesIvs: boolean;
}

export interface SpeciesBuildData {
  readonly id: string;
  readonly name: string;
  readonly abilities: string[];
  readonly items: TeambuilderItem[];
  readonly item?: string;
  readonly teraType?: string;
  readonly types: [string] | [string, string];
  readonly baseStats: StatsTable;
  readonly genders: ('M' | 'F')[];
  readonly statSystem: StatSystemId;
  readonly statRules: StatRules;
}

export interface Forme {
  readonly id: string;
  readonly name: string;
  readonly types: readonly string[];
  readonly abilities: readonly string[];
  readonly baseStats: StatsTable;
}

export interface CalcSpecies {
  readonly name: string;
  readonly weightkg: number;
  readonly nfe?: boolean;
  readonly requiredItem?: string;
}

export interface CalcData {
  readonly gen: number;
  readonly types: Readonly<Record<string, Readonly<Record<string, number>>>>;
  readonly species: Readonly<Record<string, CalcSpecies>>;
  readonly megas: readonly { readonly base: Forme; readonly mega: Forme }[];
  readonly moves: Readonly<Record<string, object>>;
  readonly items: Readonly<Record<string, { name: string }>>;
  readonly abilities: Readonly<Record<string, string>>;
}

export interface LearnsetMove {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly category: 'Physical' | 'Special' | 'Status';
  readonly basePower: number;
  readonly accuracy: number | true;
  readonly pp: number;
  readonly desc: string;
  readonly tags: string[];
  readonly isStab: boolean;
  readonly strength: number;
}

export type TeamContextType = 'matchup' | 'standalone';

export interface TeamContext {
  readonly type: TeamContextType;
  readonly id: string;
}

export interface SetIssues {
  readonly index: number;
  readonly issues: LegalityIssue[];
}

export interface Team {
  readonly slug: string;
  readonly name: string;
  readonly ruleset: string;
  readonly level: number;
  readonly context: TeamContext;
  readonly sets: PokemonSet[];
  readonly opponentSets?: PokemonSet[];
  readonly chosenSets?: number[];
  readonly issues: SetIssues[];
}

export interface SaveTeamPayload {
  readonly context: TeamContext;
  readonly name: string;
  readonly ruleset: string;
  readonly level: number;
  readonly sets: PokemonSet[];
  readonly opponentSets?: PokemonSet[];
  readonly chosenSets?: number[];
}

export interface LearnsetQuery {
  readonly id: string;
  readonly ruleset: string;
  readonly types: readonly string[];
  readonly ability?: string;
  readonly teraType?: string;
}
