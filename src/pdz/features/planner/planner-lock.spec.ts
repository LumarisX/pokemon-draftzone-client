import { lockedFirst, moveAcrossLockLine, toggleLock } from './planner-lock';

const slot = (id: string) => ({ id });
const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(slot);
const empty = slot('');
const isPicked = ({ id }: { id: string }) => !!id;

describe('planner lock line', () => {
  it('gathers locked slots at the top without reordering either side', () => {
    expect(lockedFirst([a, b, c, d], (row) => row === b || row === d)).toEqual([
      b,
      d,
      a,
      c,
    ]);
  });

  it('sends a tapped slot to its nearest place across the line', () => {
    expect(toggleLock([a, b, c, d], 1, 3)).toEqual({
      slots: [a, d, b, c],
      locked: 2,
    });
    expect(toggleLock([a, b, c, d], 2, 0)).toEqual({
      slots: [b, a, c, d],
      locked: 1,
    });
  });

  it('locks a slot dragged above the line and unlocks one dragged below', () => {
    expect(moveAcrossLockLine([a, b, c, d], 1, 3, 0, isPicked)).toEqual({
      slots: [c, a, b, d],
      locked: 2,
    });
    expect(moveAcrossLockLine([a, b, c, d], 2, 0, 2, isPicked)).toEqual({
      slots: [b, a, c, d],
      locked: 1,
    });
  });

  it('locks or unlocks several when the line itself is dragged', () => {
    expect(moveAcrossLockLine([a, b, c, d], 0, 0, 3, isPicked)).toEqual({
      slots: [a, b, c, d],
      locked: 3,
    });
    expect(moveAcrossLockLine([a, b, c, d], 3, 3, 0, isPicked).locked).toBe(0);
  });

  it('never locks an empty slot', () => {
    expect(moveAcrossLockLine([a, empty, b], 0, 0, 3, isPicked)).toEqual({
      slots: [a, b, empty],
      locked: 2,
    });
  });
});
