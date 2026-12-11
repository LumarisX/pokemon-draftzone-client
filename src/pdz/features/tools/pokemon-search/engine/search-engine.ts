import {
  PokemonFullData,
  PokemonLearnsets,
} from '@pdz/core/services/data.service';
import { displayScore, StatScores } from '@pdz/shared/data';
import {
  combineFor,
  FIELD_DEFINITIONS,
  FieldDefinition,
  isCombinable,
  SearchField,
  SearchFieldType,
  SearchFilter,
  SearchOperator,
  SearchPokemonRequest,
} from '../pokemon-search.types';

type Primitive = string | number | boolean;
type FieldValue = Primitive | Primitive[];

export type ScoresOf = (pokemon: PokemonFullData) => StatScores | undefined;
export type PoolOf = (
  pokemon: PokemonFullData,
) => { tier: string; cost: number | null } | undefined;
export type PokemonPredicate = (pokemon: PokemonFullData) => boolean;
export type QuickRank = (pokemon: PokemonFullData) => number;

export const QUICK_MOVE_MIN_LENGTH = 3;

const FIELDS = new Map(FIELD_DEFINITIONS.map((field) => [field.key, field]));

export function fieldDefinition(field: SearchField): FieldDefinition {
  return FIELDS.get(field) ?? FIELDS.get('name')!;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function moveNames(pokemon: PokemonFullData): string[] {
  const learns = pokemon.learns;
  if (!Array.isArray(learns) || learns.length === 0) return [];
  if (typeof learns[0] === 'string') return learns as string[];
  return (learns as Array<{ id?: string; name?: string }>)
    .flatMap((move) => [move.id ?? '', move.name ?? ''])
    .filter((value) => value.length > 0);
}

export class PokemonIndex {
  readonly byId: ReadonlyMap<string, PokemonFullData>;
  readonly hasMoves: boolean;
  private readonly moveKeys: string[][] = [];
  private readonly learners: string[][] = [];

  constructor(
    readonly list: readonly PokemonFullData[],
    learnsets: PokemonLearnsets | null = null,
  ) {
    this.byId = new Map(list.map((pokemon) => [pokemon.id, pokemon]));
    if (learnsets) this.addLearnsets(learnsets);
    else this.addListMoves();
    this.hasMoves = this.learners.some((ids) => ids.length > 0);
  }

  private addLearnsets({ moves, learnsets }: PokemonLearnsets): void {
    for (const move of moves) {
      this.moveKeys.push([...new Set([normalize(move.id), normalize(move.name)])]);
      this.learners.push([]);
    }
    for (const [id, indexes] of Object.entries(learnsets)) {
      if (!this.byId.has(id)) continue;
      for (const index of indexes) this.learners[index]?.push(id);
    }
  }

  private addListMoves(): void {
    const indexOf = new Map<string, number>();
    for (const pokemon of this.list) {
      for (const move of moveNames(pokemon)) {
        const key = normalize(move);
        let index = indexOf.get(key);
        if (index === undefined) {
          index = this.moveKeys.push([key]) - 1;
          this.learners.push([]);
          indexOf.set(key, index);
        }
        this.learners[index].push(pokemon.id);
      }
    }
  }

  learnersOf(matches: (move: string) => boolean): Set<string> {
    const ids = new Set<string>();
    this.moveKeys.forEach((keys, index) => {
      if (!keys.some(matches)) return;
      for (const id of this.learners[index]) ids.add(id);
    });
    return ids;
  }
}

const NO_LEARNSETS = {};
const indexes = new WeakMap<
  readonly PokemonFullData[],
  WeakMap<object, PokemonIndex>
>();

export function pokemonIndex(
  list: readonly PokemonFullData[],
  learnsets: PokemonLearnsets | null = null,
): PokemonIndex {
  let byLearnsets = indexes.get(list);
  if (!byLearnsets) indexes.set(list, (byLearnsets = new WeakMap()));
  const key = learnsets ?? NO_LEARNSETS;
  let index = byLearnsets.get(key);
  if (!index) byLearnsets.set(key, (index = new PokemonIndex(list, learnsets)));
  return index;
}

export function withoutBannedAbilities(
  list: readonly PokemonFullData[],
  pool: ReadonlyMap<string, { bannedAbilities?: readonly string[] }> | null,
): readonly PokemonFullData[] {
  if (!pool) return list;
  let changed = false;
  const next = list.map((pokemon) => {
    const banned = pool.get(pokemon.id)?.bannedAbilities;
    if (!banned?.length) return pokemon;
    changed = true;
    return {
      ...pokemon,
      abilities: pokemon.abilities.filter(
        (ability) => !banned.includes(ability),
      ),
    };
  });
  return changed ? next : list;
}

export function compileQuery(
  request: SearchPokemonRequest,
  index: PokemonIndex,
  scoresOf: ScoresOf,
  poolOf?: PoolOf,
): PokemonPredicate {
  const all: PokemonPredicate[] = [];
  const any = new Map<SearchField, PokemonPredicate[]>();
  for (const filter of request.searches) {
    const test = compileFilter(filter, index, scoresOf, poolOf);
    if (
      isCombinable(filter) &&
      combineFor(filter.field, request.combine) === 'or'
    ) {
      any.set(filter.field, [...(any.get(filter.field) ?? []), test]);
    } else {
      all.push(test);
    }
  }
  for (const tests of any.values()) {
    all.push((pokemon) => tests.some((test) => test(pokemon)));
  }
  return (pokemon) => all.every((test) => test(pokemon));
}

export function compileFilter(
  filter: SearchFilter,
  index: PokemonIndex,
  scoresOf: ScoresOf,
  poolOf?: PoolOf,
): PokemonPredicate {
  const value = filter.value;
  if (value === undefined) return () => false;
  const type = fieldDefinition(filter.field).type;
  if (filter.field === 'learns')
    return compileLearns(filter.operator, value, type, index);
  return (pokemon) => {
    const fieldValue = resolveField(pokemon, filter.field, scoresOf, poolOf);
    return (
      fieldValue !== undefined &&
      compareValues(fieldValue, filter.operator, value, type)
    );
  };
}

function compileLearns(
  operator: SearchOperator,
  value: Primitive,
  type: SearchFieldType,
  index: PokemonIndex,
): PokemonPredicate {
  const has = (ids: Set<string>) => (pokemon: PokemonFullData) =>
    ids.has(pokemon.id);
  const lacks = (ids: Set<string>) => (pokemon: PokemonFullData) =>
    !ids.has(pokemon.id);
  const equal = () =>
    index.learnersOf((move) => compareScalar(move, value, type));
  const containing = () =>
    index.learnersOf((move) => compareContains(move, value, type));
  switch (operator) {
    case 'eq':
    case 'in':
      return has(equal());
    case 'ne':
    case 'nin':
      return lacks(equal());
    case 'contains':
      return has(containing());
    case 'notContains':
      return lacks(containing());
    default:
      return () => false;
  }
}

export function compileQuick(text: string, index: PokemonIndex): QuickRank {
  const needle = normalize(text);
  const learners =
    needle.length >= QUICK_MOVE_MIN_LENGTH
      ? index.learnersOf((move) => move.includes(needle))
      : null;
  const includes = (values: readonly string[]) =>
    values.some((value) => !!value && normalize(value).includes(needle));
  return (pokemon) => {
    const name = normalize(pokemon.name);
    if (name.startsWith(needle)) return 0;
    if (name.includes(needle)) return 1;
    if (includes(pokemon.types) || includes(pokemon.abilities)) return 2;
    if (learners?.has(pokemon.id)) return 3;
    return -1;
  };
}

export function resolveField(
  pokemon: PokemonFullData,
  field: SearchField,
  scoresOf: ScoresOf,
  poolOf?: PoolOf,
): FieldValue | undefined {
  switch (field) {
    case 'poolTier':
      return poolOf?.(pokemon)?.tier || undefined;
    case 'poolCost':
      return poolOf?.(pokemon)?.cost ?? undefined;
    case 'id':
      return pokemon.id;
    case 'name':
    case 'fullname':
      return pokemon.name;
    case 'baseSpecies':
      return pokemon.baseSpecies;
    case 'num':
      return pokemon.num;
    case 'gen':
      return pokemon.gen;
    case 'tier':
      return pokemon.tier;
    case 'natDexTier':
      return pokemon.natDexTier;
    case 'doublesTier':
      return pokemon.doublesTier;
    case 'isNonstandard':
      return pokemon.isNonstandard;
    case 'types':
      return pokemon.types;
    case 'abilities':
      return pokemon.abilities;
    case 'eggGroups':
      return pokemon.eggGroups;
    case 'weaks':
      return pokemon.weaks;
    case 'resists':
      return pokemon.resists;
    case 'immunities':
      return pokemon.immunities;
    case 'tags':
      return pokemon.tags;
    case 'weightkg':
      return pokemon.weightkg;
    case 'bst':
      return pokemon.bst;
    case 'power':
    case 'bulk':
    case 'speed':
    case 'overall': {
      const score = scoresOf(pokemon)?.[field];
      return score === undefined ? undefined : displayScore(score);
    }
    case 'hp':
      return pokemon.hp;
    case 'atk':
      return pokemon.atk;
    case 'def':
      return pokemon.def;
    case 'spa':
      return pokemon.spa;
    case 'spd':
      return pokemon.spd;
    case 'spe':
      return pokemon.spe;
    case 'nfe':
      return pokemon.nfe;
    case 'evolved':
      return pokemon.evolved;
    case 'isMega':
      return pokemon.isMega;
    case 'isPrimal':
      return pokemon.isPrimal;
    case 'isGigantamax':
      return pokemon.isGigantamax;
    case 'mythical':
      return pokemon.tags.includes('Mythical');
    case 'restrictedLegendary':
      return pokemon.tags.includes('Restricted Legendary');
    case 'subLegendary':
      return pokemon.tags.includes('Sub-Legendary');
    case 'ultraBeast':
      return pokemon.tags.includes('Ultra Beast');
    case 'paradox':
      return pokemon.tags.includes('Paradox');
    case 'prevo':
      return pokemon.prevo;
    case 'evos':
      return pokemon.evos;
    case 'requiredAbility':
      return pokemon.requiredAbility;
    case 'requiredItem':
    case 'requiredItems':
      return pokemon.requiredItem;
    case 'requiredMove':
      return pokemon.requiredMove;
    case 'coverage':
      return pokemon.coverage;
    case 'learns':
      return moveNames(pokemon);
    default:
      return undefined;
  }
}

export function compareValues(
  fieldValue: FieldValue,
  operator: SearchOperator,
  filterValue: Primitive,
  type: SearchFieldType,
): boolean {
  switch (operator) {
    case 'eq':
    case 'in':
      return compareEquals(fieldValue, filterValue, type);
    case 'ne':
    case 'nin':
      return !compareEquals(fieldValue, filterValue, type);
    case 'gt':
      return compareOrdered(fieldValue, filterValue, type) > 0;
    case 'gte':
      return compareOrdered(fieldValue, filterValue, type) >= 0;
    case 'lt':
      return compareOrdered(fieldValue, filterValue, type) < 0;
    case 'lte':
      return compareOrdered(fieldValue, filterValue, type) <= 0;
    case 'contains':
      return compareContains(fieldValue, filterValue, type);
    case 'notContains':
      return !compareContains(fieldValue, filterValue, type);
    default:
      return false;
  }
}

function compareEquals(
  fieldValue: FieldValue,
  filterValue: Primitive,
  type: SearchFieldType,
): boolean {
  if (Array.isArray(fieldValue))
    return fieldValue.some((value) => compareScalar(value, filterValue, type));
  return compareScalar(fieldValue, filterValue, type);
}

function compareOrdered(
  fieldValue: FieldValue,
  filterValue: Primitive,
  type: SearchFieldType,
): number {
  if (Array.isArray(fieldValue)) return Number.NaN;
  if (type === 'number') {
    const left = Number(fieldValue);
    const right = Number(filterValue);
    if (!Number.isFinite(left) || !Number.isFinite(right)) return Number.NaN;
    return left - right;
  }
  return normalize(String(fieldValue)).localeCompare(
    normalize(String(filterValue)),
  );
}

function compareContains(
  fieldValue: FieldValue,
  filterValue: Primitive,
  type: SearchFieldType,
): boolean {
  if (Array.isArray(fieldValue))
    return fieldValue.some((value) =>
      compareContains(value, filterValue, type),
    );
  if (type === 'string')
    return normalize(String(fieldValue)).includes(
      normalize(String(filterValue)),
    );
  return compareScalar(fieldValue, filterValue, type);
}

function compareScalar(
  left: Primitive,
  right: Primitive,
  type: SearchFieldType,
): boolean {
  if (type === 'number') return Number(left) === Number(right);
  if (type === 'boolean') return Boolean(left) === Boolean(right);
  return normalize(String(left)) === normalize(String(right));
}
