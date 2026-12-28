import {
  fillStats,
  getNature,
  NEUTRAL_NATURE,
  points,
  type PokemonSet,
  setNature,
  type Stat,
  STAT_IDS,
  type StatsTable,
  type StatSystem,
} from '@pdz/sets';

export type SpreadId =
  'fast' | 'strong' | 'physicalWall' | 'specialWall' | 'none';

export const SPREADS: readonly { id: SpreadId; label: string }[] = [
  { id: 'fast', label: 'Fast Attacker' },
  { id: 'strong', label: 'Strong Attacker' },
  { id: 'physicalWall', label: 'Physically Bulky' },
  { id: 'specialWall', label: 'Specially Bulky' },
  { id: 'none', label: 'Uninvested' },
];

export function spreadFor(
  id: SpreadId,
  base: StatsTable,
  system: StatSystem,
): Partial<PokemonSet> {
  if (id === 'none') return { nature: undefined, [system.field]: fillStats(0) };
  const attack: Stat = base.atk >= base.spa ? 'atk' : 'spa';
  const unused: Stat = attack === 'atk' ? 'spa' : 'atk';
  const plan: Record<
    Exclude<SpreadId, 'none'>,
    { boost: Stat; drop: Stat; order: [Stat, Stat, Stat] }
  > = {
    fast: { boost: 'spe', drop: unused, order: [attack, 'spe', 'hp'] },
    strong: { boost: attack, drop: unused, order: [attack, 'spe', 'hp'] },
    physicalWall: { boost: 'def', drop: unused, order: ['hp', 'def', 'spd'] },
    specialWall: { boost: 'spd', drop: unused, order: ['hp', 'spd', 'def'] },
  };
  const { boost, drop, order } = plan[id];
  const rest = system.usableTotal - system.perStatMax * 2;
  return {
    nature: getNature(boost, drop).name,
    [system.field]: {
      ...fillStats(0),
      [order[0]]: system.perStatMax,
      [order[1]]: system.perStatMax,
      [order[2]]: rest,
    },
  };
}

export function defaultSpread(base: StatsTable): SpreadId {
  const attack = Math.max(base.atk, base.spa);
  if (attack >= 100 && attack >= Math.max(base.def, base.spd)) {
    return base.spe >= 80 ? 'fast' : 'strong';
  }
  return base.def >= base.spd ? 'physicalWall' : 'specialWall';
}

export function spreadOf(
  set: PokemonSet,
  base: StatsTable,
  system: StatSystem,
): SpreadId | null {
  const spent = points(set, system);
  const nature = setNature(set) ?? NEUTRAL_NATURE;
  const found = SPREADS.find(({ id }) => {
    const spread = spreadFor(id, base, system);
    const wanted = spread[system.field]!;
    return (
      (setNature({ ...set, nature: spread.nature }) ?? NEUTRAL_NATURE).name ===
        nature.name && STAT_IDS.every((stat) => wanted[stat] === spent[stat])
    );
  });
  return found?.id ?? null;
}
