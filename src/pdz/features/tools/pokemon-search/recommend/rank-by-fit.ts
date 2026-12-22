import {
  SCORE_MAX,
  SCORE_MEDIAN,
  StatScores,
  StatsTable,
} from '@pdz/shared/data';

export type FitPokemon = {
  id: string;
  name: string;
  scores: StatScores;
  stats: StatsTable;
  weaks: readonly string[];
  resists: readonly string[];
  immunities: readonly string[];
  cost?: number | null;
};

export type FitBudget = {
  left: number;
  requiredLeft: number;
  cheapest: number;
};

export type FitPreset = 'balanced' | 'offense' | 'bulk' | 'speed';

export type FitAxis = 'power' | 'bulk' | 'speed';
export type FitSide = 'physical' | 'special';

export type FitNote =
  | { kind: 'raises'; axis: FitAxis; average: number }
  | { kind: 'covers'; types: string[] }
  | { kind: 'attacker'; side: FitSide }
  | { kind: 'wall'; side: FitSide }
  | { kind: 'adds'; archetype: string }
  | { kind: 'value'; cost: number };

export type FitPart = 'strength' | 'needs' | 'types' | 'value';

export type FitResult = {
  pokemon: FitPokemon;
  fit: number;
  notes: FitNote[];
  parts: Record<FitPart, number>;
};

type Term =
  | 'strength'
  | 'power'
  | 'bulk'
  | 'speed'
  | 'offenseSplit'
  | 'bulkSplit'
  | 'typeFit'
  | 'archetype'
  | 'value';

type Weights = Record<Term, number>;

export const FIT_PRESETS: Readonly<Record<FitPreset, Weights>> = {
  balanced: {
    strength: 0.35, power: 0.1, bulk: 0.1, speed: 0.1, offenseSplit: 0.08,
    bulkSplit: 0.08, typeFit: 0.2, archetype: 0.07, value: 0.15,
  },
  offense: {
    strength: 0.35, power: 0.2, bulk: 0.03, speed: 0.15, offenseSplit: 0.1,
    bulkSplit: 0.03, typeFit: 0.12, archetype: 0.05, value: 0.12,
  },
  bulk: {
    strength: 0.35, power: 0.05, bulk: 0.2, speed: 0.03, offenseSplit: 0.05,
    bulkSplit: 0.12, typeFit: 0.22, archetype: 0.05, value: 0.12,
  },
  speed: {
    strength: 0.35, power: 0.1, bulk: 0.03, speed: 0.22, offenseSplit: 0.08,
    bulkSplit: 0.03, typeFit: 0.12, archetype: 0.07, value: 0.12,
  },
};

export const ARCHETYPES = [
  { name: 'Broken', center: [8.12, 8.29, 7.58] },
  { name: 'Slow Powerhouses', center: [7.56, 5.92, 2.22] },
  { name: 'Fast Attackers', center: [7.41, 2.61, 7.61] },
  { name: 'Walls', center: [2.53, 7.78, 2.16] },
  { name: 'Speedsters', center: [2.26, 1.9, 7.64] },
  { name: 'All-Rounders', center: [5, 5, 5] },
  { name: 'Underpowered', center: [2.2, 2.74, 2.77] },
] as const;

const TARGET = 6;
const ATTACKER_POWER = SCORE_MEDIAN;
const SIDE_MARGIN = 1.1;
const SPLIT_SCALE = 0.3;
const SHARED_WEAKNESS = 2;
const VARIETY_DEPTH = 30;

type Side = FitSide | 'mixed';

const PART_OF: Readonly<Record<Term, FitPart>> = {
  strength: 'strength',
  power: 'needs',
  bulk: 'needs',
  speed: 'needs',
  offenseSplit: 'needs',
  bulkSplit: 'needs',
  archetype: 'needs',
  typeFit: 'types',
  value: 'value',
};

export function attackSide(pokemon: FitPokemon): Side {
  const { atk, spa } = pokemon.stats;
  if (atk >= spa * SIDE_MARGIN) return 'physical';
  if (spa >= atk * SIDE_MARGIN) return 'special';
  return 'mixed';
}

function bulkLean(pokemon: FitPokemon): number {
  const { hp, def, spd } = pokemon.stats;
  const hpStat = 2 * hp + 204;
  return Math.log((hpStat * (2 * def + 99)) / (hpStat * (2 * spd + 99)));
}

export function archetypeOf(scores: StatScores): string {
  let best: string = ARCHETYPES[0].name;
  let bestDistance = Infinity;
  for (const archetype of ARCHETYPES) {
    const [p, b, s] = archetype.center;
    const distance =
      (scores.power - p) ** 2 + (scores.bulk - b) ** 2 + (scores.speed - s) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = archetype.name;
    }
  }
  return best;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const average = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

type TeamProfile = {
  size: number;
  averages: Record<FitAxis, number>;
  offenseLean: number;
  attackers: number;
  bulkLean: number;
  problemTypes: Map<string, number>;
  archetypes: Set<string>;
};

function covers(pokemon: FitPokemon, type: string): boolean {
  return pokemon.resists.includes(type) || pokemon.immunities.includes(type);
}

function profile(team: readonly FitPokemon[]): TeamProfile {
  const attackers = team.filter((p) => p.scores.power >= ATTACKER_POWER);
  let physical = 0;
  let special = 0;
  for (const attacker of attackers) {
    const side = attackSide(attacker);
    if (side === 'physical') physical += 1;
    else if (side === 'special') special += 1;
    else {
      physical += 0.5;
      special += 0.5;
    }
  }

  const problemTypes = new Map<string, number>();
  for (const type of new Set(team.flatMap((p) => p.weaks))) {
    const weak = team.filter((p) => p.weaks.includes(type)).length;
    const covered = team.filter((p) => covers(p, type)).length;
    if (weak >= SHARED_WEAKNESS && weak > covered) {
      problemTypes.set(type, (weak - covered) / weak);
    }
  }

  return {
    size: team.length,
    averages: {
      power: average(team.map((p) => p.scores.power)),
      bulk: average(team.map((p) => p.scores.bulk)),
      speed: average(team.map((p) => p.scores.speed)),
    },
    offenseLean: attackers.length ? (physical - special) / attackers.length : 0,
    attackers: attackers.length,
    bulkLean: average(team.map(bulkLean)),
    problemTypes,
    archetypes: new Set(team.map((p) => archetypeOf(p.scores))),
  };
}

type Contribution = { term: Term; amount: number; note?: FitNote };

function axisNeed(
  axis: FitAxis,
  team: TeamProfile,
  candidate: FitPokemon,
): Contribution {
  if (!team.size) return { term: axis, amount: 0 };
  const average = team.averages[axis];
  const need = clamp((TARGET - average) / TARGET, 0, 1);
  const lift = clamp((candidate.scores[axis] - average) / SCORE_MAX, 0, 1);
  const amount = clamp(need * lift * 4, 0, 1);
  return {
    term: axis,
    amount,
    note:
      amount > 0.15 && average < SCORE_MEDIAN
        ? { kind: 'raises', axis, average }
        : undefined,
  };
}

function offenseSplit(team: TeamProfile, candidate: FitPokemon): Contribution {
  if (team.attackers < 2 || candidate.scores.power < ATTACKER_POWER) {
    return { term: 'offenseSplit', amount: 0 };
  }
  const side = attackSide(candidate);
  if (side === 'mixed') return { term: 'offenseSplit', amount: 0 };
  const wanted = team.offenseLean > 0 ? 'special' : 'physical';
  const need = Math.abs(team.offenseLean);
  const amount = side === wanted ? need : -need / 2;
  return {
    term: 'offenseSplit',
    amount,
    note: amount >= 0.5 ? { kind: 'attacker', side } : undefined,
  };
}

function bulkSplit(team: TeamProfile, candidate: FitPokemon): Contribution {
  if (!team.size) return { term: 'bulkSplit', amount: 0 };
  const need = clamp(Math.abs(team.bulkLean) / SPLIT_SCALE, 0, 1);
  const direction = team.bulkLean > 0 ? -1 : 1;
  const help = clamp((direction * bulkLean(candidate)) / SPLIT_SCALE, -1, 1);
  const amount = need * help * (candidate.scores.bulk / SCORE_MAX) * 2;
  const side = direction > 0 ? 'physical' : 'special';
  return {
    term: 'bulkSplit',
    amount,
    note: amount > 0.3 ? { kind: 'wall', side } : undefined,
  };
}

function typeFit(team: TeamProfile, candidate: FitPokemon): Contribution {
  if (!team.problemTypes.size) return { term: 'typeFit', amount: 0 };
  const problems = [...team.problemTypes.entries()];
  const covered = problems.filter(([type]) => covers(candidate, type));
  const worsened = problems.filter(([type]) => candidate.weaks.includes(type));
  const weight = (list: [string, number][]) =>
    list.reduce((sum, [, severity]) => sum + severity, 0);
  const amount = clamp(weight(covered) - weight(worsened), -1, 1);
  const note: FitNote | undefined = covered.length
    ? {
        kind: 'covers',
        types: covered.sort((a, b) => b[1] - a[1]).map(([type]) => type),
      }
    : undefined;
  return { term: 'typeFit', amount, note };
}

function archetypeMix(team: TeamProfile, candidate: FitPokemon): Contribution {
  if (team.size < 2) return { term: 'archetype', amount: 0 };
  const archetype = archetypeOf(candidate.scores);
  if (archetype === 'Underpowered' || team.archetypes.has(archetype)) {
    return { term: 'archetype', amount: 0 };
  }
  return { term: 'archetype', amount: 1, note: { kind: 'adds', archetype } };
}

function costValue(
  candidate: FitPokemon,
  medians: ReadonlyMap<number, number>,
  budget: FitBudget | undefined,
): Contribution {
  if (candidate.cost == null) return { term: 'value', amount: 0 };
  const median = medians.get(candidate.cost);
  let amount = median === undefined ? 0 : clamp((candidate.scores.overall - median) / SCORE_MEDIAN, -1, 1);
  if (budget && budget.requiredLeft > 0) {
    const fairShare = budget.left / budget.requiredLeft;
    if (candidate.cost > fairShare && fairShare > 0) {
      amount -= clamp((candidate.cost - fairShare) / fairShare, 0, 1) * 0.6;
    }
  }
  return {
    term: 'value',
    amount,
    note: amount > 0.25 ? { kind: 'value', cost: candidate.cost } : undefined,
  };
}

function costMedians(pool: readonly FitPokemon[]): Map<number, number> {
  const byCost = new Map<number, number[]>();
  for (const pokemon of pool) {
    if (pokemon.cost == null) continue;
    const list = byCost.get(pokemon.cost) ?? [];
    list.push(pokemon.scores.overall);
    byCost.set(pokemon.cost, list);
  }
  const medians = new Map<number, number>();
  for (const [cost, list] of byCost) {
    list.sort((a, b) => a - b);
    medians.set(cost, list[Math.floor(list.length / 2)]);
  }
  return medians;
}

export function isAffordable(
  candidate: Pick<FitPokemon, 'cost'>,
  budget: FitBudget | undefined,
): boolean {
  if (!budget || candidate.cost == null) return true;
  return candidate.cost <= maxAffordableCost(budget);
}

export function maxAffordableCost(budget: FitBudget): number {
  const slotsAfter = Math.max(0, budget.requiredLeft - 1);
  return budget.left - budget.cheapest * slotsAfter;
}

function evaluate(
  candidate: FitPokemon,
  team: TeamProfile,
  weights: Weights,
  medians: ReadonlyMap<number, number>,
  budget: FitBudget | undefined,
): Omit<FitResult, 'pokemon'> {
  const contributions: Contribution[] = [
    { term: 'strength', amount: candidate.scores.overall / SCORE_MAX },
    axisNeed('power', team, candidate),
    axisNeed('bulk', team, candidate),
    axisNeed('speed', team, candidate),
    offenseSplit(team, candidate),
    bulkSplit(team, candidate),
    typeFit(team, candidate),
    archetypeMix(team, candidate),
    costValue(candidate, medians, budget),
  ];
  const fit = contributions.reduce((sum, c) => sum + c.amount * weights[c.term], 0);
  const notes = contributions
    .filter((c) => c.note && c.amount > 0)
    .sort((a, b) => b.amount * weights[b.term] - a.amount * weights[a.term])
    .slice(0, 3)
    .map((c) => c.note!);
  const parts: Record<FitPart, number> = { strength: 0, needs: 0, types: 0, value: 0 };
  for (const c of contributions) {
    parts[PART_OF[c.term]] += c.amount * weights[c.term];
  }
  return { fit, notes, parts };
}

export function rankByFit(
  candidates: readonly FitPokemon[],
  team: readonly FitPokemon[],
  preset: FitPreset = 'balanced',
  options: { budget?: FitBudget; pool?: readonly FitPokemon[] } = {},
): FitResult[] {
  const weights = FIT_PRESETS[preset];
  const medians = costMedians(options.pool ?? candidates);
  const onTeam = new Set(team.map((p) => p.id));
  const open = candidates.filter((p) => !onTeam.has(p.id));
  let remaining = open.filter((p) => isAffordable(p, options.budget));
  const overBudget = open.filter((p) => !isAffordable(p, options.budget));

  const picked: FitResult[] = [];
  let hypothetical = [...team];

  while (remaining.length && picked.length < VARIETY_DEPTH) {
    const teamProfile = profile(hypothetical);
    let best: FitResult | undefined;
    for (const pokemon of remaining) {
      const result = {
        pokemon,
        ...evaluate(pokemon, teamProfile, weights, medians, options.budget),
      };
      if (!best || result.fit > best.fit) best = result;
    }
    if (!best) break;
    const chosen = best;
    picked.push(chosen);
    hypothetical = [...hypothetical, chosen.pokemon];
    remaining = remaining.filter((p) => p.id !== chosen.pokemon.id);
  }

  const teamProfile = profile(team);
  const scoreAgainstTeam = (pokemon: FitPokemon): FitResult => ({
    pokemon,
    ...evaluate(pokemon, teamProfile, weights, medians, options.budget),
  });
  const ordered = picked.map((result) => scoreAgainstTeam(result.pokemon));
  const byFit = (a: FitResult, b: FitResult) => b.fit - a.fit;
  const rest = remaining.map(scoreAgainstTeam).sort(byFit);
  const over = overBudget.map(scoreAgainstTeam).sort(byFit);

  return [...ordered, ...rest, ...over];
}
