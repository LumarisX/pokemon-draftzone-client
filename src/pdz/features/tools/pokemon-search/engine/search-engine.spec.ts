import { PokemonFullData } from '@pdz/core/services/data.service';
import { OPERATOR_DEFINITIONS } from '../pokemon-search.types';
import {
  compareValues,
  compileFilter,
  compileQuery,
  compileQuick,
  moveNames,
  pokemonIndex,
  PokemonIndex,
  withoutBannedAbilities,
} from './search-engine';

function mon(
  id: string,
  name: string,
  types: string[],
  abilities: string[],
  learns: string[],
  extra: Partial<PokemonFullData> = {},
): PokemonFullData {
  return {
    id,
    name,
    types,
    abilities,
    learns,
    coverage: [],
    tags: [],
    spe: 80,
    ...extra,
  } as unknown as PokemonFullData;
}

const LIST = [
  mon('charizard', 'Charizard', ['Fire', 'Flying'], ['Blaze'], ['Flamethrower', 'Air Slash', 'U-turn']),
  mon('charmander', 'Charmander', ['Fire'], ['Blaze'], ['Ember', 'Scratch']),
  mon('clefable', 'Clefable', ['Fairy'], ['Magic Guard'], ['Moonblast', 'Charm', 'Flamethrower']),
  mon('landorus', 'Landorus', ['Ground', 'Flying'], ['Intimidate'], ['Earthquake', 'U-turn'], { spe: 91 }),
  mon('blissey', 'Blissey', ['Normal'], ['Natural Cure'], ['Soft-Boiled'], { spe: 55 }),
];

const scoresOf = () => undefined;

describe('search engine', () => {
  let index: PokemonIndex;
  beforeEach(() => (index = new PokemonIndex(LIST)));

  it('matches learnset filters exactly as a scan of every move would', () => {
    const values = ['flamethrower', 'U-TURN', 'thrower', 'char', 'surf', ''];
    for (const { key: operator } of OPERATOR_DEFINITIONS) {
      for (const value of values) {
        const filter = { field: 'learns' as const, operator, value };
        const fast = LIST.filter(compileFilter(filter, index, scoresOf));
        const scan = LIST.filter((pokemon) =>
          compareValues(moveNames(pokemon), operator, value, 'string'),
        );
        expect([operator, value, fast]).toEqual([operator, value, scan]);
      }
    }
  });

  it('matches the same Pokémon from a learnset table as from the list', () => {
    const names = [...new Set(LIST.flatMap(moveNames))].sort();
    const learnsets = {
      moves: names.map((name) => ({ id: name.toLowerCase().replace(/[^a-z0-9]/g, ''), name })),
      learnsets: Object.fromEntries(
        LIST.map((pokemon) => [pokemon.id, moveNames(pokemon).map((move) => names.indexOf(move))]),
      ),
    };
    const lean = LIST.map(({ learns: _learns, ...pokemon }) => pokemon as PokemonFullData);
    const fromTable = new PokemonIndex(lean, learnsets);

    expect(new PokemonIndex(lean).hasMoves).toBe(false);
    expect(fromTable.hasMoves).toBe(true);
    for (const { key: operator } of OPERATOR_DEFINITIONS) {
      for (const value of ['Flamethrower', 'u-turn', 'thrower', 'surf']) {
        const filter = { field: 'learns' as const, operator, value };
        const ids = (from: PokemonIndex, list: PokemonFullData[]) =>
          list.filter(compileFilter(filter, from, scoresOf)).map((p) => p.id);
        expect([operator, value, ids(fromTable, lean)]).toEqual([operator, value, ids(index, LIST)]);
      }
    }
    expect(LIST.filter(compileFilter({ field: 'learns', operator: 'eq', value: 'uturn' }, fromTable, scoresOf)).map((p) => p.id)).toEqual(['charizard', 'landorus']);
  });

  it('ignores learnset entries for Pokémon outside the list', () => {
    const table = new PokemonIndex(LIST.slice(0, 1), {
      moves: [{ id: 'flamethrower', name: 'Flamethrower' }],
      learnsets: { charizard: [0], clefable: [0], missingno: [0, 9] },
    });

    expect([...table.learnersOf((move) => move === 'flamethrower')]).toEqual(['charizard']);
  });

  describe('combining filters', () => {
    const type = (value: string, operator: 'contains' | 'notContains' = 'contains') =>
      ({ field: 'types' as const, operator, value });
    const fast = { field: 'spe' as const, operator: 'gt' as const, value: 85 };
    const ids = (searches: Parameters<typeof compileQuery>[0]['searches'], combine = {}) =>
      LIST.filter(compileQuery({ searches, combine }, index, scoresOf)).map((p) => p.id);

    it('needs every field to match', () => {
      expect(ids([type('fire'), fast])).toEqual([]);
      expect(ids([type('flying'), fast])).toEqual(['landorus']);
    });

    it('matches any value of one field by default', () => {
      expect(ids([type('fire'), type('fairy')])).toEqual(['charizard', 'charmander', 'clefable']);
    });

    it('matches every value of one field when set to all', () => {
      expect(ids([type('fire'), type('flying')], { types: 'and' })).toEqual(['charizard']);
    });

    it('keeps any inside a field and all across fields', () => {
      expect(ids([type('fire'), type('ground'), fast])).toEqual(['landorus']);
    });

    it('always needs every negated value', () => {
      expect(ids([type('fire', 'notContains'), type('flying', 'notContains')])).toEqual(['clefable', 'blissey']);
    });

    it('needs every learnset move by default', () => {
      const learns = (value: string) => ({ field: 'learns' as const, operator: 'contains' as const, value });
      expect(ids([learns('flamethrower'), learns('u-turn')])).toEqual(['charizard']);
    });

    it('matches everything with no filters', () => {
      expect(ids([])).toHaveLength(5);
    });
  });

  describe('tier list fields', () => {
    const pool = new Map([
      ['charizard', { tier: 'S', cost: 18 }],
      ['clefable', { tier: 'A', cost: 12 }],
      ['landorus', { tier: 'S', cost: 20 }],
      ['blissey', { tier: 'C', cost: null }],
    ]);
    const poolOf = (pokemon: PokemonFullData) => pool.get(pokemon.id);
    const ids = (searches: Parameters<typeof compileQuery>[0]['searches']) =>
      LIST.filter(compileQuery({ searches }, index, scoresOf, poolOf)).map((p) => p.id);

    it('matches any picked tier', () => {
      expect(ids([{ field: 'poolTier', operator: 'eq', value: 'S' }])).toEqual(['charizard', 'landorus']);
      expect(
        ids([
          { field: 'poolTier', operator: 'eq', value: 'a' },
          { field: 'poolTier', operator: 'eq', value: 'c' },
        ]),
      ).toEqual(['clefable', 'blissey']);
    });

    it('compares cost and skips Pokémon without one', () => {
      expect(ids([{ field: 'poolCost', operator: 'lte', value: 18 }])).toEqual(['charizard', 'clefable']);
    });

    it('matches nothing without a tier list', () => {
      const filter = { field: 'poolTier' as const, operator: 'eq' as const, value: 'S' };
      expect(LIST.filter(compileFilter(filter, index, scoresOf))).toEqual([]);
    });
  });

  describe('quick search', () => {
    const rank = (text: string) => {
      const quick = compileQuick(text, index);
      return Object.fromEntries(
        LIST.map((pokemon) => [pokemon.id, quick(pokemon)]).filter(([, r]) => r !== -1),
      );
    };

    it('ranks name starts, then name contains, then type or ability, then move', () => {
      expect(rank('char')).toEqual({ charizard: 0, charmander: 0, clefable: 3 });
      expect(rank('zard')).toEqual({ charizard: 1 });
      expect(rank('fly')).toEqual({ charizard: 2, landorus: 2 });
      expect(rank('intim')).toEqual({ landorus: 2 });
      expect(rank('earthq')).toEqual({ landorus: 3 });
    });

    it('skips moves for one or two letters', () => {
      expect(rank('ea')).toEqual({});
      expect(rank('ear')).toEqual({ landorus: 3 });
    });

    it('ignores case and surrounding space', () => {
      expect(rank('  CHARI ')).toEqual({ charizard: 0 });
    });

    it('survives empty ability slots from older generations', () => {
      const articuno = mon('articuno', 'Articuno', ['Ice', 'Flying'], ['Pressure', null, null] as unknown as string[], []);
      const quick = compileQuick('pressure', new PokemonIndex([articuno]));
      expect(quick(articuno)).toBe(2);
    });

    it('skips an ability the tier list bans for that Pokémon', () => {
      const torkoal = mon('torkoal', 'Torkoal', ['Fire'], ['White Smoke', 'Drought', 'Shell Armor'], []);
      const ninetales = mon('ninetales', 'Ninetales', ['Fire'], ['Flash Fire', 'Drought'], []);
      const list = withoutBannedAbilities(
        [torkoal, ninetales],
        new Map([['torkoal', { bannedAbilities: ['Drought'] }]]),
      );
      const quick = compileQuick('drought', new PokemonIndex(list));

      expect(list[0].abilities).toEqual(['White Smoke', 'Shell Armor']);
      expect(quick(list[0])).toBe(-1);
      expect(quick(list[1])).toBe(2);
    });

    it('keeps the same list when nothing is banned', () => {
      expect(withoutBannedAbilities(LIST, new Map())).toBe(LIST);
      expect(withoutBannedAbilities(LIST, null)).toBe(LIST);
    });
  });

  it('builds one index per list and learnset table', () => {
    const learnsets = { moves: [], learnsets: {} };
    expect(pokemonIndex(LIST)).toBe(pokemonIndex(LIST));
    expect(pokemonIndex(LIST, learnsets)).toBe(pokemonIndex(LIST, learnsets));
    expect(pokemonIndex(LIST, learnsets)).not.toBe(pokemonIndex(LIST));
    expect(pokemonIndex([...LIST])).not.toBe(pokemonIndex(LIST));
  });
});
