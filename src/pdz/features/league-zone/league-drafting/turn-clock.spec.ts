import { activeMsLeft, pausedUntil, wallTimeBefore } from './turn-clock';

const HOUR = 3_600_000;
const at = (hours: number) => new Date(hours * HOUR).toISOString();
const night = [{ start: at(4), end: at(12) }];

describe('turn clock', () => {
  it('leaves pause hours out of the time left', () => {
    expect(activeMsLeft(3 * HOUR, 13 * HOUR, night)).toBe(2 * HOUR);
  });

  it('counts plain time with no pauses', () => {
    expect(activeMsLeft(0, HOUR, undefined)).toBe(HOUR);
  });

  it('never goes below zero', () => {
    expect(activeMsLeft(2 * HOUR, HOUR, [])).toBe(0);
  });

  it('says when a running pause ends', () => {
    expect(pausedUntil(5 * HOUR, night)).toBe(12 * HOUR);
    expect(pausedUntil(13 * HOUR, night)).toBeNull();
  });

  it('steps back over a pause', () => {
    expect(wallTimeBefore(12.5 * HOUR, HOUR, night)).toBe(3.5 * HOUR);
  });
});
