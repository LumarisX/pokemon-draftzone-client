import {
  calcStat,
  MAX_IV,
  type Nature,
  type PokemonSet,
  setNature,
  type Stat,
  type StatSystem,
  withIv,
  withPoints,
} from '@pdz/sets';

export interface StatCurve {
  readonly stat: Stat;
  readonly base: number;
  readonly iv: number;
  readonly level: number;
  readonly nature: Nature | undefined;
  readonly rules: StatSystem;
}

export interface StatStep {
  readonly points: number;
  readonly value: number;
}

export function valueAt(
  { stat, base, iv, level, nature, rules }: StatCurve,
  points: number,
): number {
  return calcStat(
    stat,
    base,
    rules.usesIvs ? iv : MAX_IV,
    rules.toEv(points),
    level,
    nature,
  );
}

export function statSteps(curve: StatCurve): StatStep[] {
  const { perStatMax, granularity } = curve.rules;
  const steps: StatStep[] = [];
  for (let points = 0; points <= perStatMax; points += granularity) {
    const value = valueAt(curve, points);
    if (value !== steps.at(-1)?.value) steps.push({ points, value });
  }
  return steps;
}

export interface TotalStep {
  readonly iv: number;
  readonly points: number;
  readonly value: number;
  readonly jump: boolean;
}

export function totalSteps(curve: StatCurve): TotalStep[] {
  const { perStatMax, granularity, usesIvs } = curve.rules;
  const spreads: { iv: number; points: number }[] = [];
  for (let iv = usesIvs ? 0 : MAX_IV; iv < MAX_IV; iv++)
    spreads.push({ iv, points: 0 });
  for (let points = 0; points <= perStatMax; points += granularity)
    spreads.push({ iv: MAX_IV, points });

  const steps: TotalStep[] = [];
  let plainBefore = 0;
  for (const { iv, points } of spreads) {
    const value = valueAt({ ...curve, iv }, points);
    const before = steps.at(-1);
    if (value === before?.value) {
      const allIvs = iv === MAX_IV && points === 0 && steps.length > 1;
      if (allIvs) steps[steps.length - 1] = { ...before, iv };
      continue;
    }
    const plain = valueAt({ ...curve, iv, nature: undefined }, points);
    const jump =
      before !== undefined && value - before.value > plain - plainBefore;
    steps.push({ iv, points, value, jump });
    plainBefore = plain;
  }
  return steps;
}

export function spreadForTotal(
  curve: StatCurve,
  target: number,
): TotalStep | undefined {
  const steps = totalSteps(curve);
  return steps.find(({ value }) => value >= target) ?? steps.at(-1);
}

export function withTotal(
  set: PokemonSet,
  rules: StatSystem,
  base: number,
  stat: Stat,
  target: number,
): PokemonSet {
  const spread = spreadForTotal(
    {
      stat,
      base,
      iv: set.ivs[stat],
      level: set.level,
      nature: setNature(set),
      rules,
    },
    target,
  );
  if (!spread) return set;
  const next = withPoints(set, rules, stat, spread.points);
  return rules.usesIvs ? withIv(next, stat, spread.iv) : next;
}

export function buildNotches(
  steps: readonly StatStep[],
  keep: (value: number) => boolean,
): number[] {
  return steps
    .filter(
      ({ value }, index) =>
        index === 0 || index === steps.length - 1 || keep(value),
    )
    .map(({ points }) => points);
}

export function nearestIndex(
  values: readonly number[],
  target: number,
): number {
  if (values.length === 0) return 0;
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [index, value] of values.entries()) {
    const distance = Math.abs(value - target);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  return best;
}
