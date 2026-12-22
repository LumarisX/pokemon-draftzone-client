import { RowScrollStrategy } from './row-scroll-strategy';

describe('RowScrollStrategy', () => {
  const strategy = new RowScrollStrategy();

  it('places rows of different heights', () => {
    strategy.setHeights([44, 44, 28, 44]);
    expect(strategy.totalHeight).toBe(160);
    expect(strategy.offsetOf(3)).toBe(116);
    expect(strategy.indexAt(-10)).toBe(0);
    expect(strategy.indexAt(87)).toBe(1);
    expect(strategy.indexAt(88)).toBe(2);
    expect(strategy.indexAt(116)).toBe(3);
    expect(strategy.indexAt(9999)).toBe(3);
  });

  it('handles an empty list', () => {
    strategy.setHeights([]);
    expect(strategy.totalHeight).toBe(0);
    expect(strategy.indexAt(50)).toBe(0);
  });
});
