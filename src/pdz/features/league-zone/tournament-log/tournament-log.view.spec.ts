import { TournamentLogEntry } from './tournament-log.service';
import { byDay, describeValue, toLogItem } from './tournament-log.view';

const entry = (overrides: Partial<TournamentLogEntry>): TournamentLogEntry => ({
  seq: 1,
  at: '2026-12-29T12:00:00.000Z',
  actorName: 'Misty',
  type: 'pool.changed',
  tags: [],
  audience: 'public',
  summary: 'Changed something in Pool A',
  ...overrides,
});

describe('toLogItem', () => {
  it('shows the place, the change and no old value when there was none', () => {
    const item = toLogItem(
      entry({
        target: { kind: 'pool', name: 'Pool A' },
        details: {
          changes: [
            { field: 'a', label: 'Pick order', before: 'Snake', after: 'Linear' },
            { field: 'b', label: 'Pool name', before: null, after: 'Pool A' },
            { field: 'c', label: 'Discord channel' },
          ],
        },
      }),
    );
    expect(item.place).toBe('Pool A');
    expect(item.rows).toEqual([
      { field: 'a', label: 'Pick order', before: 'Snake', after: 'Linear' },
      { field: 'b', label: 'Pool name', after: 'Pool A' },
      { field: 'c', label: 'Discord channel', after: 'Edited' },
    ]);
  });

  it('keeps the sentence of an older entry that has nothing else', () => {
    expect(
      toLogItem(entry({ target: { kind: 'pool', name: 'Pool A' } })).place,
    ).toBe('Changed something in Pool A');
  });

  it('shows a one-off event beside its place', () => {
    expect(
      toLogItem(
        entry({
          event: 'Pool created',
          target: { kind: 'pool', name: 'Pool B' },
        }),
      ),
    ).toMatchObject({ place: 'Pool B', event: 'Pool created', rows: [] });
  });
});

describe('byDay', () => {
  it('groups entries under their day and names an earlier year', () => {
    const at = (iso: string) => toLogItem(entry({ at: iso }));
    const days = byDay(
      [
        at('2026-12-29T14:00:00'),
        at('2026-12-29T09:00:00'),
        at('2025-12-29T09:00:00'),
      ],
      new Date('2026-12-30T00:00:00'),
    );
    expect(days.map(({ items }) => items.length)).toEqual([2, 1]);
    expect(days[1].day).toContain('2025');
  });
});

describe('describeValue', () => {
  it('words tier requirements, switches and empty values', () => {
    expect(
      describeValue([
        { tier: 'S', required: 1, max: null },
        { tier: 'A', required: 2, max: 3 },
      ]),
    ).toBe('S: 1, A: 2 (max 3)');
    expect(describeValue(true)).toBe('On');
    expect(describeValue(null)).toBe('None');
  });
});
