import { ScheduleRound, defaultRoundName } from './schedule.model';
import {
  addDays,
  applyDeadlines,
  moveLaterDeadlines,
  paceDeadlines,
  shiftDeadline,
  suggestedDeadline,
} from './schedule-deadlines';

const local = (month: number, day: number, hour = 20) =>
  new Date(2026, month - 1, day, hour).toISOString();

const round = (index: number, matchDeadline?: string): ScheduleRound => ({
  key: `r${index}`,
  name: `Round ${index + 1}`,
  matchDeadline: matchDeadline ?? null,
});

describe('round deadlines', () => {
  it('keeps the local time of day across a clock change', () => {
    for (let day = 1; day <= 365; day++) {
      const start = new Date(2026, 0, day, 20);
      const next = new Date(addDays(start.toISOString(), 7));
      expect(next.getHours()).toBe(20);
      const shifted = new Date(
        shiftDeadline(
          start.toISOString(),
          local(1, 1),
          local(1, 8),
        ),
      );
      expect(shifted.getTime()).toBe(next.getTime());
    }
  });

  it('fills each round one pace after the one before', () => {
    expect([...paceDeadlines([], 0, 3, local(1, 4), 5)]).toEqual([
      [0, local(1, 4)],
      [1, local(1, 9)],
      [2, local(1, 14)],
    ]);
  });

  it('never replaces a deadline and carries on from it', () => {
    const rounds = [round(0), round(1, local(1, 20)), round(2)];
    const filled = paceDeadlines(rounds, 0, 4, local(1, 4), 7);
    expect([...filled]).toEqual([
      [0, local(1, 4)],
      [2, local(1, 27)],
      [3, local(2, 3)],
    ]);
    const draft = applyDeadlines({ rounds, stages: [], matches: [] }, filled);
    expect(draft.rounds.map((r) => r.matchDeadline)).toEqual([
      local(1, 4),
      local(1, 20),
      local(1, 27),
    ]);
  });

  it('fills nothing without a first deadline', () => {
    expect(paceDeadlines([], 0, 3, null, 7).size).toBe(0);
  });

  it('suggests the next stage start from the last deadline before it', () => {
    const rounds = [round(0, local(1, 4)), round(1, local(1, 11)), round(2)];
    expect(suggestedDeadline(rounds, 2, 3)).toBe(local(1, 14));
    expect(suggestedDeadline(rounds, 3, 3)).toBe(local(1, 17));
    expect(suggestedDeadline(rounds, 0, 3)).toBeNull();
  });

  it('moves only the later deadlines, trades included', () => {
    const rounds = [
      round(0, local(1, 4)),
      round(1, local(1, 11)),
      { ...round(2, local(1, 18)), tradeDeadline: local(1, 16, 12) },
      round(3),
    ];
    const moved = moveLaterDeadlines(rounds, 1, local(1, 11), local(1, 13, 21));
    expect(moved.map((r) => r.matchDeadline)).toEqual([
      local(1, 4),
      local(1, 11),
      local(1, 20, 21),
      null,
    ]);
    expect(moved[2].tradeDeadline).toBe(local(1, 18, 13));
    expect(moved[3]).toBe(rounds[3]);
  });

  it('names new rounds "Round", and keeps "Week" where a schedule uses it', () => {
    expect(defaultRoundName([], 1)).toBe('Round 1');
    expect(defaultRoundName([round(0)], 2)).toBe('Round 2');
    expect(defaultRoundName([{ name: 'Week 1' }], 2)).toBe('Week 2');
    expect(
      defaultRoundName([{ name: 'Week 1' }, { name: 'Semifinals' }], 3),
    ).toBe('Week 3');
  });
});
