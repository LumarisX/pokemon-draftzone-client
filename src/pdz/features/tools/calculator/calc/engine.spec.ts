import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type CalcPokemon,
  type CalcState,
  EMPTY_FIELD,
  EMPTY_MOVE,
  EMPTY_SIDE,
  emptyState,
} from './calc.models';
import { CalcEngine } from './engine';

const engine = new CalcEngine({
  statSystem: 'evs',
  generation: JSON.parse(
    readFileSync(join(__dirname, 'calc.fixture.json'), 'utf8'),
  ),
});

function mon(id: string, change: Partial<CalcPokemon> = {}): CalcPokemon {
  return { ...engine.create(id)!, ...change };
}

function knowing(...ids: string[]) {
  return ids.map((id) => ({ ...EMPTY_MOVE, id }));
}

function facing(
  left: CalcPokemon,
  right: CalcPokemon,
  change: Partial<CalcState> = {},
): CalcState {
  return { ...emptyState('test'), pokemon: [left, right], ...change };
}

const first = { side: 0, slot: 0 } as const;

function range(state: CalcState): readonly [number, number] {
  const answer = engine.answer(state, first);
  if (answer?.kind !== 'hit') throw new Error(JSON.stringify(answer));
  return [answer.min, answer.max];
}

describe('CalcEngine', () => {
  const chomp = mon('garchomp', {
    ability: 'roughskin',
    nature: 'Adamant',
    points: { hp: 0, atk: 252, def: 0, spa: 0, spd: 0, spe: 0 },
    moves: knowing('earthquake'),
  });
  const cat = mon('incineroar', { ability: 'blaze' });

  it('matches the number Showdown gives', () => {
    expect(range(facing(chomp, cat))).toEqual([392, 464]);
  });

  it('raises damage on a critical hit', () => {
    const crit = { ...chomp, moves: [{ ...chomp.moves[0], crit: true }] };
    expect(range(facing(crit, cat))[0]).toBeGreaterThan(
      range(facing(chomp, cat))[1],
    );
  });

  it('lowers spread damage in doubles', () => {
    const doubles = facing(chomp, cat, {
      field: { ...EMPTY_FIELD, doubles: true },
    });
    expect(range(doubles)[1]).toBeLessThan(range(facing(chomp, cat))[1]);
  });

  it('counts Stealth Rock toward the KO', () => {
    const state = facing(
      { ...chomp, moves: knowing('dragonclaw') },
      mon('charizard'),
      { sides: [EMPTY_SIDE, { ...EMPTY_SIDE, stealthRock: true }] },
    );
    expect(engine.detail(state, first)?.text).toContain('after Stealth Rock');
  });

  it('drops the foe with Intimidate and lets Competitive answer it', () => {
    const entered = engine.entered(
      facing(
        mon('incineroar', { ability: 'intimidate' }),
        mon('milotic', { ability: 'competitive' }),
      ),
    );
    expect(entered?.pokemon[1]?.boosts.atk).toBe(-1);
    expect(entered?.pokemon[1]?.boosts.spa).toBe(2);
  });

  it('sets the weather an ability brings', () => {
    const entered = engine.entered(
      facing(mon('pelipper', { ability: 'drizzle' }), cat),
    );
    expect(entered?.field.weather).toBe('raindance');
  });

  it('keeps the Speed of a Pokémon holding a Z-Crystal', () => {
    const state = facing({ ...chomp, item: 'rockiumz' }, cat);
    expect(engine.speed(state, 0)).toBe(engine.stats(chomp).spe);
  });

  it('turns a move into its Z-Move', () => {
    const holder = {
      ...chomp,
      item: 'rockiumz',
      moves: [{ ...EMPTY_MOVE, id: 'stoneedge', zMove: true }],
    };
    expect(engine.answer(facing(holder, cat), first)?.name).toBe(
      'Continental Crush',
    );
  });

  it('keeps battle edits when only the set changes', () => {
    const crit = { ...chomp, moves: [{ ...chomp.moves[0], crit: true }] };
    const fitted = engine.fit({ ...crit, status: 'brn' })!;
    const set = engine.toSet(fitted);
    const next = engine.withSet(fitted, {
      ...set,
      item: 'choiceband',
      moves: ['earthquake', 'dragonclaw', null, null],
    });
    expect(next.status).toBe('brn');
    expect(next.item).toBe('choiceband');
    expect(next.moves[0].crit).toBe(true);
    expect(next.moves[1]).toEqual({ ...EMPTY_MOVE, id: 'dragonclaw' });
  });

  it('gives no answer for an empty slot', () => {
    expect(
      engine.answer(facing({ ...chomp, moves: knowing() }, cat), first),
    ).toBeNull();
  });
});
