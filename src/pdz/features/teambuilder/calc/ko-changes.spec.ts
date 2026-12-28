import { koChanges } from './ko-changes';

const totals = Array.from({ length: 64 }, (_, index) => 200 + index);

describe('koChanges', () => {
  it('finds where a KO first becomes possible and where it is certain', () => {
    const koAt = (total: number) =>
      total < 217 ? '2HKO' : total < 241 ? `${total - 210}% OHKO` : 'OHKO';
    expect(koChanges(totals, koAt)).toEqual([
      { total: 217, ko: '7% OHKO' },
      { total: 241, ko: 'OHKO' },
    ]);
  });

  it('ignores a chance that only grows', () => {
    expect(koChanges(totals, (total) => `${total - 199}% OHKO`)).toEqual([]);
  });

  it('asks for few totals', () => {
    const koAt = jest.fn((total: number) => (total < 230 ? '3HKO' : '2HKO'));
    koChanges(totals, koAt);
    expect(koAt.mock.calls.length).toBeLessThan(10);
  });

  it('handles nothing to compare', () => {
    expect(koChanges([], () => 'OHKO')).toEqual([]);
  });
});
