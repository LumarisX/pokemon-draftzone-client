import type {
  CalcData,
  LearnsetMove,
} from '@pdz/features/teambuilder/data/teambuilder.models';
import { DamageCalc, type Fighter, isDependable, speedOf } from './damage';

const DATA: CalcData = {
  gen: 9,
  types: {
    Ground: { Fire: 2, Steel: 2, Flying: 0 },
    Water: { Fire: 2, Steel: 1 },
    Steel: { Fire: 0.5, Steel: 0.5 },
  },
  species: {
    garchomp: { name: 'Garchomp', weightkg: 95 },
    heatran: { name: 'Heatran', weightkg: 430 },
  },
  megas: [],
  moves: {
    earthquake: { target: 'allAdjacent' },
    bulletseed: { multihit: [2, 5] },
  },
  items: {
    airballoon: { name: 'Air Balloon' },
    choiceband: { name: 'Choice Band' },
  },
  abilities: { flashfire: 'Flash Fire', levitate: 'Levitate' },
};

const move = (change: Partial<LearnsetMove> = {}): LearnsetMove => ({
  id: 'earthquake',
  name: 'Earthquake',
  type: 'Ground',
  category: 'Physical',
  basePower: 100,
  accuracy: 100,
  pp: 10,
  desc: '',
  tags: [],
  isStab: true,
  strength: 0,
  ...change,
});

const garchomp: Fighter = {
  id: 'garchomp',
  level: 100,
  stats: { hp: 357, atk: 359, def: 226, spa: 176, spd: 206, spe: 333 },
  types: ['Dragon', 'Ground'],
};
const heatran: Fighter = {
  id: 'heatran',
  level: 100,
  stats: { hp: 323, atk: 194, def: 248, spa: 296, spd: 248, spe: 190 },
  types: ['Fire', 'Steel'],
  ability: 'flashfire',
};

describe('DamageCalc', () => {
  const calc = new DamageCalc(DATA, false);

  it('matches the Showdown calculator for a known hit', () => {
    const hit = calc.hit(garchomp, heatran, move())!;
    expect([hit.min, hit.max]).toEqual([193.1, 227.8]);
    expect(hit.ko).toBe('OHKO');
    expect(hit.kills).toBe(true);
  });

  it('reads items, abilities and tera by id', () => {
    const plain = calc.hit(garchomp, heatran, move())!;
    const against = (change: Partial<Fighter>) =>
      calc.hit(garchomp, { ...heatran, ...change }, move())!;
    expect(against({ item: 'airballoon' }).ko).toBe('No damage');
    expect(against({ ability: 'levitate' }).max).toBe(0);
    expect(against({ tera: 'Flying' }).max).toBe(0);
    expect(
      calc.hit({ ...garchomp, item: 'choiceband' }, heatran, move())!.min,
    ).toBeGreaterThan(plain.min);
  });

  it('weakens spread moves in doubles', () => {
    const doubles = new DamageCalc(DATA, true);
    const single = calc.hit(garchomp, heatran, move())!;
    expect(doubles.hit(garchomp, heatran, move())!.max).toBeCloseTo(
      single.max * 0.75,
      -1,
    );
  });

  it('uses the stats and level it is given under Champions rules', () => {
    const champions = new DamageCalc({ ...DATA, gen: 0 }, false);
    const at = (level: number) =>
      champions.hit({ ...garchomp, level }, heatran, move())!.max;
    expect(at(100)).toBe(227.8);
    expect(at(50)).toBeLessThan(at(100) * 0.6);
  });

  it('takes power and type from the ruleset, not the engine', () => {
    const weak = calc.hit(garchomp, heatran, move({ basePower: 50 }))!;
    const steel = calc.hit(garchomp, heatran, move({ type: 'Steel' }))!;
    expect(weak.max).toBeLessThan(140);
    expect(steel.max).toBeLessThan(weak.max);
  });

  it('gives no answer for a Pokémon or move it cannot work out', () => {
    expect(calc.hit({ ...garchomp, id: 'nobody' }, heatran, move())).toBeNull();
    expect(
      calc.hit(
        garchomp,
        heatran,
        move({ id: 'counter', name: 'Counter', basePower: 0 }),
      ),
    ).toBeNull();
  });
});

describe('isDependable', () => {
  it('leaves out conditional, charging and shaky moves', () => {
    expect(isDependable(move())).toBe(true);
    expect(isDependable(move({ id: 'suckerpunch' }))).toBe(false);
    expect(isDependable(move({ tags: ['Charge'] }))).toBe(false);
    expect(isDependable(move({ accuracy: 50 }))).toBe(false);
  });
});

describe('speedOf', () => {
  it('counts a Choice Scarf', () => {
    expect(speedOf({ ...garchomp, item: 'choicescarf' })).toBe(499);
  });
});
