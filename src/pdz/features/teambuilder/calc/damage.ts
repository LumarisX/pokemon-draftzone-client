import { calculate, Field, Move, Pokemon } from '@smogon/calc/dist/adaptable';
import type * as Engine from '@smogon/calc/dist/data/interface';
import type {
  CalcData,
  LearnsetMove,
} from '@pdz/features/teambuilder/data/teambuilder.models';
import type { StatsTable } from '@pdz/sets';

export interface Fighter {
  readonly id: string;
  readonly level: number;
  readonly stats: StatsTable;
  readonly types: readonly string[];
  readonly ability?: string;
  readonly item?: string;
  readonly tera?: string | null;
  readonly gender?: string;
}

export interface Hit {
  readonly move: LearnsetMove;
  readonly min: number;
  readonly max: number;
  readonly average: number;
  readonly ko: string;
  readonly kills: boolean;
}

const CONDITIONAL = new Set([
  'explosion',
  'selfdestruct',
  'mistyexplosion',
  'finalgambit',
  'focuspunch',
  'lastresort',
  'dreameater',
  'belch',
  'synchronoise',
  'futuresight',
  'doomdesire',
  'steelroller',
  'fakeout',
  'firstimpression',
  'suckerpunch',
  'thunderclap',
  'upperhand',
]);

export type Trend = 'up' | 'down';

export function trendOf(now: Hit | null, before: Hit | null): Trend | null {
  const change = (now?.average ?? 0) - (before?.average ?? 0);
  if (Math.abs(change) < 0.05) return null;
  return change > 0 ? 'up' : 'down';
}

export function isDependable(move: LearnsetMove): boolean {
  if (move.category === 'Status') return false;
  if (CONDITIONAL.has(move.id) || move.tags.includes('Charge')) return false;
  return move.accuracy === true || move.accuracy >= 70;
}

export function speedOf(fighter: Pick<Fighter, 'stats' | 'item'>): number {
  if (fighter.item === 'choicescarf')
    return Math.floor(fighter.stats.spe * 1.5);
  if (fighter.item === 'ironball') return Math.floor(fighter.stats.spe / 2);
  return fighter.stats.spe;
}

export class DamageCalc {
  private readonly gen: Engine.Generation;
  private readonly field: Field;
  private readonly fighters = new WeakMap<Fighter, Pokemon | null>();

  constructor(
    private readonly data: CalcData,
    doubles: boolean,
  ) {
    this.gen = generationFrom(data);
    this.field = new Field({ gameType: doubles ? 'Doubles' : 'Singles' });
  }

  hit(attacker: Fighter, defender: Fighter, move: LearnsetMove): Hit | null {
    if (move.category === 'Status') return null;
    const me = this.pokemon(attacker);
    const them = this.pokemon(defender);
    if (!me || !them) return null;
    try {
      const result = calculate(
        this.gen,
        me,
        them,
        new Move(this.gen, move.name, {
          ability: me.ability,
          item: me.item,
          overrides: {
            basePower: move.basePower,
            type: move.type as Engine.TypeName,
            category: move.category,
          },
        }),
        this.field,
      );
      const [min, max] = result.range();
      if (!Number.isFinite(max) || (max === 0 && move.basePower === 0))
        return null;
      const { hp } = defender.stats;
      let ko: string | undefined;
      return {
        move,
        min: percent(min, hp),
        max: percent(max, hp),
        average: percent((min + max) / 2, hp),
        kills: min >= hp,
        get ko() {
          return (ko ??=
            max === 0 ? 'No damage' : label(result.kochance(false)));
        },
      };
    } catch {
      return null;
    }
  }

  strongest(
    attacker: Fighter,
    defender: Fighter,
    moves: readonly LearnsetMove[],
  ): Hit[] {
    return moves
      .map((move) => this.hit(attacker, defender, move))
      .filter((hit): hit is Hit => hit !== null)
      .sort((a, b) => b.average - a.average);
  }

  private pokemon(fighter: Fighter): Pokemon | null {
    const known = this.fighters.get(fighter);
    if (known !== undefined) return known;
    const species = this.data.species[fighter.id];
    const pokemon = species
      ? withStats(
          new Pokemon(this.gen, species.name, {
            level: fighter.level,
            gender: (fighter.gender || 'N') as Engine.GenderName,
            ability: this.data.abilities[
              fighter.ability ?? ''
            ] as Engine.AbilityName,
            item: this.data.items[fighter.item ?? '']?.name as Engine.ItemName,
            teraType: (fighter.tera || undefined) as Engine.TypeName,
            overrides: {
              types: [...fighter.types] as [Engine.TypeName],
            },
          }),
          fighter,
        )
      : null;
    this.fighters.set(fighter, pokemon);
    return pokemon;
  }
}

function withStats(pokemon: Pokemon, fighter: Fighter): Pokemon {
  pokemon.level = fighter.level;
  pokemon.rawStats = { ...fighter.stats };
  pokemon.stats = { ...fighter.stats };
  pokemon.originalCurHP = fighter.stats.hp;
  pokemon.clone = () =>
    withStats(Pokemon.prototype.clone.call(pokemon), fighter);
  return pokemon;
}

function percent(damage: number, hp: number): number {
  return Math.floor((damage / hp) * 1000) / 10;
}

function label({ chance, n }: { chance?: number; n: number }): string {
  if (n === 0 || n > 4) return '5+ hits';
  const name = n === 1 ? 'OHKO' : `${n}HKO`;
  if (chance === undefined || chance >= 1) return name;
  return `${Math.max(1, Math.min(99, Math.round(chance * 100)))}% ${name}`;
}

function collection<T>(find: (id: string) => object | undefined) {
  return {
    get: (id: string) => find(id) as T | undefined,
    *[Symbol.iterator](): IterableIterator<T> {},
  };
}

function generationFrom(data: CalcData): Engine.Generation {
  const names = [...Object.keys(data.types), '???', 'Stellar'];
  const neutral = Object.fromEntries(names.map((name) => [name, 1]));
  const types = new Map(
    names.map((name) => [
      name === '???' ? '' : name.toLowerCase(),
      {
        kind: 'Type',
        name,
        effectiveness: { ...neutral, ...data.types[name] },
      },
    ]),
  );
  const noStats = { hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1 };
  return {
    num: data.gen as Engine.GenerationNum,
    abilities: collection<Engine.Ability>((id) => ({
      name: data.abilities[id],
    })),
    items: collection<Engine.Item>((id) => data.items[id]),
    moves: collection<Engine.Move>((id) => ({
      id,
      flags: {},
      ...data.moves[id],
    })),
    species: collection<Engine.Specie>(
      (id) =>
        data.species[id] && { id, baseStats: noStats, ...data.species[id] },
    ),
    types: collection<Engine.Type>((id) => types.get(id)),
    natures: collection<Engine.Nature>(() => ({})),
  };
}
