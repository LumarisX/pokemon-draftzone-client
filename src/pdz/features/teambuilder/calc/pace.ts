import {
  MAX_IV,
  type PokemonSet,
  setNature,
  setStats,
  type Stat,
  type StatsTable,
  type StatSystem,
  withIv,
  withNature,
  withPoints,
} from '@pdz/sets';
import { speedOf } from './damage';

export type Pace = 'outspeed' | 'underspeed';

export function paceOf(
  set: PokemonSet,
  system: StatSystem,
  base: StatsTable,
): number {
  return speedOf({ stats: setStats(set, system, base), item: set.item });
}

function withSpeedNature(set: PokemonSet, base: StatsTable): PokemonSet {
  const nature = setNature(set);
  const swaps = nature && nature.boost !== nature.drop;
  const drop: Stat =
    swaps && nature.drop !== 'spe'
      ? nature.drop
      : swaps && nature.boost === 'atk'
        ? 'spa'
        : swaps && nature.boost === 'spa'
          ? 'atk'
          : base.atk > base.spa
            ? 'spa'
            : 'atk';
  return withNature(set, 'spe', drop);
}

function withSlowNature(set: PokemonSet, base: StatsTable): PokemonSet {
  const nature = setNature(set);
  const swaps = nature && nature.boost !== nature.drop;
  const boost: Stat =
    swaps && nature.boost !== 'spe'
      ? nature.boost
      : swaps && nature.drop === 'atk'
        ? 'spa'
        : swaps && nature.drop === 'spa'
          ? 'atk'
          : base.atk > base.spa
            ? 'atk'
            : 'spa';
  return withNature(set, boost, 'spe');
}

function pointSteps(set: PokemonSet, system: StatSystem): PokemonSet[] {
  const full = system.usesIvs ? withIv(set, 'spe', MAX_IV) : set;
  const steps: PokemonSet[] = [];
  for (let value = 0; value <= system.perStatMax; value += system.granularity) {
    steps.push(withPoints(full, system, 'spe', value));
  }
  return steps;
}

function ivSteps(set: PokemonSet, system: StatSystem): PokemonSet[] {
  if (!system.usesIvs) return [];
  const empty = withPoints(set, system, 'spe', 0);
  return Array.from({ length: MAX_IV }, (_, index) =>
    withIv(empty, 'spe', MAX_IV - 1 - index),
  );
}

export function paceSet(
  set: PokemonSet,
  system: StatSystem,
  base: StatsTable,
  rival: number,
  pace: Pace,
): PokemonSet | null {
  const speed = (option: PokemonSet) => paceOf(option, system, base);

  if (pace === 'outspeed') {
    return (
      [set, withSpeedNature(set, base)]
        .flatMap((option) => pointSteps(option, system))
        .find((option) => speed(option) > rival) ?? null
    );
  }

  const slow = withSlowNature(set, base);
  const raised = setNature(set)?.boost === 'spe';
  const stages = [
    pointSteps(set, system),
    raised ? [] : ivSteps(set, system),
    pointSteps(slow, system),
    ivSteps(slow, system),
  ];
  for (const stage of stages) {
    const best = stage
      .filter((option) => speed(option) < rival)
      .reduce<PokemonSet | null>(
        (found, option) =>
          !found || speed(option) > speed(found) ? option : found,
        null,
      );
    if (best) return best;
  }
  return null;
}

export function paceLimit(
  set: PokemonSet,
  system: StatSystem,
  base: StatsTable,
  pace: Pace,
): number {
  const options =
    pace === 'outspeed'
      ? pointSteps(withSpeedNature(set, base), system)
      : [
          ...pointSteps(withSlowNature(set, base), system).slice(0, 1),
          ...ivSteps(withSlowNature(set, base), system),
        ];
  const speeds = options.map((option) => paceOf(option, system, base));
  return pace === 'outspeed' ? Math.max(...speeds) : Math.min(...speeds);
}
