import { PlannerSlot, reservedTiers } from './planner-context';

const empty = (count: number): PlannerSlot[] =>
  Array.from({ length: count }, () => ({ tier: '', locked: false }));

describe('reservedTiers', () => {
  it('reserves the last open slots inside the minimum, in requirement order', () => {
    const slots = empty(6);

    const reserved = reservedTiers(
      slots,
      [
        { tierName: 'S', required: 1 },
        { tierName: 'A', required: 2 },
      ],
      5,
    );

    expect(reserved).toEqual([null, null, 'S', 'A', 'A', null]);
  });

  it('counts picks already in a required tier', () => {
    const slots = empty(4);
    slots[0] = { id: 'garchomp', tier: 'A', locked: false };

    const reserved = reservedTiers(slots, [{ tierName: 'A', required: 2 }], 4);

    expect(reserved).toEqual([null, null, null, 'A']);
  });

  it('skips filled and locked slots and spills past the minimum when it must', () => {
    const slots = empty(4);
    slots[0] = { id: 'garchomp', tier: 'B', locked: false };
    slots[1] = { tier: '', locked: true };

    const reserved = reservedTiers(slots, [{ tierName: 'S', required: 2 }], 3);

    expect(reserved).toEqual([null, null, 'S', 'S']);
  });

  it('reserves nothing once every requirement is met', () => {
    const slots = empty(3);
    slots[0] = { id: 'garchomp', tier: 'S', locked: false };

    expect(
      reservedTiers(slots, [{ tierName: 'S', required: 1 }], 3),
    ).toEqual([null, null, null]);
  });
});
