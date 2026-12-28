import { createSet, getStatSystem } from '@pdz/sets';
import { defaultSpread, spreadFor, spreadOf, SPREADS } from './spreads';

const base = { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 };

describe('spreads', () => {
  it.each(['evs', 'statPoints'] as const)('recognises its own in %s', (id) => {
    const system = getStatSystem(id);
    for (const spread of SPREADS) {
      const set = createSet({
        id: 'garchomp',
        ...spreadFor(spread.id, base, system),
      });
      expect(spreadOf(set, base, system)).toBe(spread.id);
      expect(
        spreadOf({ ...set, nature: 'Quirky', evs: base }, base, system),
      ).toBeNull();
    }
  });

  it('guesses a role from the base stats', () => {
    const wall = { hp: 50, atk: 63, def: 152, spa: 53, spd: 142, spe: 35 };
    expect(defaultSpread(base)).toBe('fast');
    expect(defaultSpread({ ...base, spe: 50 })).toBe('strong');
    expect(defaultSpread(wall)).toBe('physicalWall');
    expect(defaultSpread({ ...base, atk: 112, def: 118 })).toBe('physicalWall');
    expect(defaultSpread({ ...wall, spd: 160 })).toBe('specialWall');
  });
});
