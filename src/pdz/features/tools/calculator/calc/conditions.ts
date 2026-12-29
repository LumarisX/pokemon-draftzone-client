import {
  type CalcField,
  type CalcPokemon,
  type CalcSide,
  type CalcState,
  otherSide,
  type SideIndex,
} from './calc.models';

interface Named {
  readonly id: string;
  readonly name: string;
}

export const WEATHERS: readonly Named[] = [
  { id: 'sunnyday', name: 'Sun' },
  { id: 'raindance', name: 'Rain' },
  { id: 'sandstorm', name: 'Sand' },
  { id: 'snowscape', name: 'Snow' },
  { id: 'desolateland', name: 'Harsh Sun' },
  { id: 'primordialsea', name: 'Heavy Rain' },
  { id: 'deltastream', name: 'Strong Winds' },
];

export const TERRAINS: readonly Named[] = [
  { id: 'electricterrain', name: 'Electric Terrain' },
  { id: 'grassyterrain', name: 'Grassy Terrain' },
  { id: 'mistyterrain', name: 'Misty Terrain' },
  { id: 'psychicterrain', name: 'Psychic Terrain' },
];

export const ROOMS: readonly Named[] = [
  { id: 'trickroom', name: 'Trick Room' },
  { id: 'gravity', name: 'Gravity' },
  { id: 'magicroom', name: 'Magic Room' },
  { id: 'wonderroom', name: 'Wonder Room' },
];

type FlagOf<T> = {
  [K in keyof T]: T[K] extends boolean ? K : never;
}[keyof T];

export type SideFlag = FlagOf<CalcSide>;
export type PokemonFlag = Exclude<FlagOf<CalcPokemon>, 'terastallized'>;

export const SIDE_FLAGS: readonly {
  readonly id: SideFlag;
  readonly name: string;
  readonly doubles?: boolean;
}[] = [
  { id: 'reflect', name: 'Reflect' },
  { id: 'lightScreen', name: 'Light Screen' },
  { id: 'auroraVeil', name: 'Aurora Veil' },
  { id: 'tailwind', name: 'Tailwind' },
  { id: 'helpingHand', name: 'Helping Hand', doubles: true },
];

export interface Situations {
  readonly fallen: boolean;
  readonly flags: readonly {
    readonly id: PokemonFlag;
    readonly name: string;
  }[];
}

export function situationsOf(
  state: CalcState,
  side: SideIndex,
  moveTypes: readonly string[],
): Situations {
  const pokemon = state.pokemon[side];
  if (!pokemon) return { fallen: false, flags: [] };
  const foe = state.pokemon[otherSide(side)];
  const flags: readonly (readonly [boolean, PokemonFlag, string])[] = [
    [moveTypes.includes('Electric'), 'charged', 'Charged'],
    [pokemon.ability === 'flashfire', 'flashFire', 'Flash Fire Active'],
    [pokemon.ability === 'slowstart', 'slowStart', 'Slow Start Active'],
    [foe?.ability === 'stakeout', 'justSwitchedIn', 'Just Switched In'],
  ];
  return {
    fallen:
      pokemon.ability === 'supremeoverlord' ||
      pokemon.moves.some(({ id }) => id === 'lastrespects'),
    flags: flags
      .filter(([applies]) => applies)
      .map(([, id, name]) => ({ id, name })),
  };
}

export function fieldSummary(field: CalcField): string[] {
  const active = [field.weather, field.terrain, ...field.rooms];
  return [
    field.doubles ? 'Doubles' : 'Singles',
    ...[...WEATHERS, ...TERRAINS, ...ROOMS]
      .filter(({ id }) => active.includes(id))
      .map(({ name }) => name),
  ];
}

export function sideSummary(
  state: CalcState,
  side: SideIndex,
  situations: Situations,
  abilityName: (id: string) => string,
): string[] {
  const conditions = state.sides[side];
  const pokemon = state.pokemon[side];
  const { doubles } = state.field;
  const words: string[] = [];
  if (conditions.stealthRock) words.push('Stealth Rock');
  if (conditions.spikes > 0) words.push(`Spikes ×${conditions.spikes}`);
  for (const flag of SIDE_FLAGS)
    if (conditions[flag.id] && (doubles || !flag.doubles))
      words.push(flag.name);
  if (doubles && conditions.allyAbility)
    words.push(`Ally’s ${abilityName(conditions.allyAbility)}`);
  if (conditions.substitute) words.push('Substitute');
  if (!pokemon) return words;
  for (const { id, name } of situations.flags)
    if (pokemon[id]) words.push(name);
  if (situations.fallen && pokemon.fallenAllies > 0)
    words.push(`${pokemon.fallenAllies} Fainted`);
  return words;
}
