import { createSet, getStatSystem, setNature } from '@pdz/sets';
import { paceLimit, paceOf, paceSet } from './pace';

const evs = getStatSystem('evs');
const points = getStatSystem('statPoints');
const base = { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 };
const garchomp = createSet({ id: 'garchomp', level: 100, nature: 'Adamant' });

describe('pace', () => {
  it('outspeeds by one with the fewest EVs', () => {
    const next = paceSet(garchomp, evs, base, 280, 'outspeed')!;
    expect(paceOf(next, evs, base)).toBe(281);
    expect(next.nature).toBe('Adamant');
    expect(next.evs.spe).toBe(164);
  });

  it('takes a Speed nature only when EVs are not enough', () => {
    const next = paceSet(garchomp, evs, base, 320, 'outspeed')!;
    expect(paceOf(next, evs, base)).toBeGreaterThan(320);
    expect(next.nature).toBe('Jolly');
  });

  it('stays just under without going over', () => {
    const next = paceSet(garchomp, evs, base, 280, 'underspeed')!;
    expect(paceOf(next, evs, base)).toBe(279);
    expect(next.nature).toBe('Adamant');
  });

  it('drops IVs, then the nature, when no EVs is still too fast', () => {
    const lowIvs = paceSet(garchomp, evs, base, 230, 'underspeed')!;
    expect(paceOf(lowIvs, evs, base)).toBe(229);
    expect(lowIvs.evs.spe).toBe(0);
    expect(lowIvs.nature).toBe('Adamant');
    const slow = paceSet(garchomp, evs, base, 200, 'underspeed')!;
    expect(paceOf(slow, evs, base)).toBeLessThan(200);
    expect(setNature(slow)).toMatchObject({ boost: 'atk', drop: 'spe' });
  });

  it('counts a Choice Scarf', () => {
    const scarfed = { ...garchomp, item: 'choicescarf' };
    const over = paceSet(scarfed, evs, base, 400, 'outspeed')!;
    const under = paceSet(scarfed, evs, base, 400, 'underspeed')!;
    expect(paceOf(over, evs, base)).toBeGreaterThan(400);
    expect(paceOf(over, evs, base)).toBeLessThan(403);
    expect(paceOf(under, evs, base)).toBeLessThan(400);
  });

  it.each([evs, points])('agrees with its limits under $label', (system) => {
    for (const pace of ['outspeed', 'underspeed'] as const) {
      const limit = paceLimit(garchomp, system, base, pace);
      const step = pace === 'outspeed' ? -1 : 1;
      expect(paceSet(garchomp, system, base, limit, pace)).toBeNull();
      const next = paceSet(garchomp, system, base, limit + step, pace)!;
      expect(paceOf(next, system, base)).toBe(limit);
      if (!system.usesIvs) expect(next.ivs).toEqual(garchomp.ivs);
    }
  });
});
