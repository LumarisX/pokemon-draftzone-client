import {
  getNature,
  getStatSystem,
  MAX_IV,
  type Nature,
  type Stat,
} from '@pdz/sets';
import { spreadForTotal, type StatCurve, totalSteps, valueAt } from './notches';

const natures: [string, Nature | undefined][] = [
  ['neutral', undefined],
  ['raised', getNature('spe', 'hp')],
  ['lowered', getNature('atk', 'spe')],
];

const curve = (
  system: 'evs' | 'statPoints',
  level: number,
  nature?: Nature,
  stat: Stat = 'spe',
): StatCurve => ({
  stat,
  base: 100,
  iv: MAX_IV,
  level,
  nature,
  rules: getStatSystem(system),
});

describe('spreadForTotal', () => {
  describe.each(['evs', 'statPoints'] as const)('%s', (system) => {
    describe.each([50, 100])('level %s', (level) => {
      it.each(natures)('reaches every total, %s', (_, nature) => {
        for (const stat of ['spe', 'hp'] as const) {
          const at = curve(system, level, nature, stat);
          const { perStatMax } = at.rules;
          for (const { value } of totalSteps(at)) {
            const spread = spreadForTotal(at, value)!;
            expect(valueAt({ ...at, iv: spread.iv }, spread.points)).toBe(
              value,
            );
          }
          const most = spreadForTotal(at, 9999)!;
          expect(most.value).toBe(valueAt(at, perStatMax));
        }
      });
    });
  });

  it('goes past 5 SPs in Champions', () => {
    expect(spreadForTotal(curve('statPoints', 50), 126)?.points).toBe(6);
    expect(spreadForTotal(curve('statPoints', 50), 152)?.points).toBe(32);
  });

  it('keeps 31 IVs when no EVs are needed', () => {
    for (const level of [50, 100]) {
      const at = curve('evs', level);
      expect(spreadForTotal(at, valueAt(at, 0))).toMatchObject({
        iv: 31,
        points: 0,
      });
    }
  });
});
