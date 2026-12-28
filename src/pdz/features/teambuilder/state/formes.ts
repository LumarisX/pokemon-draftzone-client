import { type PokemonSet, toID } from '@pdz/sets';
import type { CalcData, Forme } from '../data/teambuilder.models';

export interface MegaState {
  readonly base: Forme;
  readonly mega: Forme;
  readonly stone: string | null;
  readonly ready: boolean;
}

export function megaStateOf(
  data: CalcData | null,
  set: Pick<PokemonSet, 'id' | 'item'>,
): MegaState | null {
  if (!data) return null;
  const item = toID(set.item ?? '');
  for (const { base, mega } of data.megas) {
    if (mega.id !== set.id && base.id !== set.id) continue;
    const stone = data.species[mega.id]?.requiredItem ?? null;
    const ready = stone === null || stone === item;
    if (mega.id === set.id || (stone !== null && ready))
      return { base, mega, stone, ready };
  }
  return null;
}

export function abilityIn(
  abilities: readonly string[],
  ability: string | undefined,
): string | undefined {
  if (!ability) return undefined;
  const ids = abilities.map(toID);
  const id = toID(ability);
  return ids.includes(id) ? id : (ids[0] ?? id);
}
