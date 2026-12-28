import type { CalcData, Forme } from '../data/teambuilder.models';
import { abilityIn, megaStateOf } from './formes';

const forme = (id: string): Forme => ({
  id,
  name: id,
  types: ['Fire'],
  abilities: ['Blaze'],
  baseStats: { hp: 78, atk: 84, def: 78, spa: 109, spd: 85, spe: 100 },
});

const DATA: CalcData = {
  gen: 9,
  types: {},
  species: {
    charizardmegax: {
      name: 'Charizard-Mega-X',
      weightkg: 110.5,
      requiredItem: 'charizarditex',
    },
    charizardmegay: {
      name: 'Charizard-Mega-Y',
      weightkg: 100.5,
      requiredItem: 'charizarditey',
    },
    rayquazamega: { name: 'Rayquaza-Mega', weightkg: 392 },
  },
  megas: [
    { base: forme('charizard'), mega: forme('charizardmegax') },
    { base: forme('charizard'), mega: forme('charizardmegay') },
    { base: forme('rayquaza'), mega: forme('rayquazamega') },
  ],
  moves: {},
  items: {},
  abilities: {},
};

describe('megaStateOf', () => {
  const state = (id: string, item?: string) => megaStateOf(DATA, { id, item });

  it('evolves a drafted Mega only while it holds its stone', () => {
    expect(state('charizardmegay', 'charizarditey')?.ready).toBe(true);
    expect(state('charizardmegay', 'choicescarf')?.ready).toBe(false);
    expect(state('charizardmegay')?.stone).toBe('charizarditey');
  });

  it('picks the Mega from the stone a regular Pokémon holds', () => {
    expect(state('charizard', 'charizarditey')?.mega.id).toBe('charizardmegay');
    expect(state('charizard', 'lifeorb')).toBeNull();
    expect(state('garchomp')).toBeNull();
  });

  it('needs no stone when the Mega has none', () => {
    expect(state('rayquazamega', 'lifeorb')?.ready).toBe(true);
    expect(state('rayquaza', 'lifeorb')).toBeNull();
  });
});

describe('abilityIn', () => {
  it('keeps a listed ability and falls back to the first one', () => {
    expect(abilityIn(['Huge Power'], 'analytic')).toBe('hugepower');
    expect(abilityIn(['Natural Cure', 'Analytic'], 'analytic')).toBe(
      'analytic',
    );
    expect(abilityIn(['Huge Power'], undefined)).toBeUndefined();
  });
});
