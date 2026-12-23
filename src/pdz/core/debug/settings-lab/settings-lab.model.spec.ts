import { EMPTY_SETTINGS } from '@pdz/features/league-zone/tournament-settings/tournament-settings.store';
import {
  addPrize,
  blankQuestion,
  customTiebreakers,
  discordErrors,
  generalErrors,
  movePoints,
  moveRange,
  ordinal,
  pausedSpans,
  removePrize,
  retireQuestion,
  signUpErrors,
  rosterSpots,
  skipLengths,
  usualTiebreakers,
} from './settings-lab.model';

describe('settings lab model', () => {
  it('never leaves a minimum above its maximum', () => {
    const range = { min: 10, max: 12 };
    expect(moveRange(range, 'min', 14)).toEqual({ min: 14, max: 14 });
    expect(moveRange(range, 'max', 8)).toEqual({ min: 8, max: 8 });
    expect(moveRange(range, 'min', 11)).toEqual({ min: 11, max: 12 });
    expect(moveRange({ min: 0, max: null }, 'min', 3)).toEqual({
      min: 3,
      max: null,
    });
  });

  it('shows required spots first, then open, then optional', () => {
    expect(
      rosterSpots({
        ...EMPTY_SETTINGS,
        draftCountMin: 3,
        draftCountMax: 4,
        tierRequirements: [{ tierId: 'a', required: 1, max: null }],
      }),
    ).toEqual(['required', 'open', 'open', 'optional']);
  });

  it('shortens turns per skip, never under a minute', () => {
    expect(skipLengths(240, 'half')).toBe('4h, then 2h, then 1h');
    expect(skipLengths(240, 'three-quarters')).toBe('4h, then 3h, then 2h 15m');
    expect(skipLengths(2, 'half')).toBe('2m, then 1m, then 1m');
  });

  it('keeps a win worth at least a draw and a draw at least a loss', () => {
    const points = { pointsWin: 3, pointsDraw: 1, pointsLoss: 0 };
    expect(movePoints(points, 'pointsWin', 0)).toEqual({
      pointsWin: 0,
      pointsDraw: 0,
      pointsLoss: 0,
    });
    expect(movePoints(points, 'pointsDraw', 4)).toEqual({
      pointsWin: 4,
      pointsDraw: 4,
      pointsLoss: 0,
    });
    expect(movePoints(points, 'pointsLoss', 2)).toEqual({
      pointsWin: 3,
      pointsDraw: 2,
      pointsLoss: 2,
    });
  });

  it('calls tiebreakers custom only when they differ from the usual order', () => {
    const tiebreakers = usualTiebreakers('pokemon');
    expect(customTiebreakers({ ...EMPTY_SETTINGS, tiebreakers })).toBe(false);
    expect(
      customTiebreakers({ ...EMPTY_SETTINGS, diffMode: 'game', tiebreakers }),
    ).toBe(true);
  });

  it('splits a pause that crosses midnight', () => {
    expect(pausedSpans('18:00', '06:00')).toEqual([
      { left: 0, width: 25 },
      { left: 75, width: 25 },
    ]);
    expect(pausedSpans('08:00', '08:00')).toEqual([]);
  });

  it('gives a new prize place whatever is left', () => {
    const split = addPrize([{ place: 1, percent: 70 }]);
    expect(split[1]).toEqual({ place: 2, percent: 30 });
    expect(addPrize(split)[2]).toEqual({ place: 3, percent: 0 });
    expect(removePrize(split, 1)).toEqual([{ place: 1, percent: 30 }]);
    expect([1, 2, 3, 4, 11, 21].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '21st',
    ]);
  });

  it('flags what General cannot save', () => {
    const ready = { ...EMPTY_SETTINGS, name: 'Cup' };
    expect(generalErrors(ready)).toEqual({});
    expect(
      Object.keys(
        generalErrors({
          ...ready,
          name: ' ',
          prizeSplit: [{ place: 1, percent: 90 }],
        }),
      ),
    ).toEqual(['name', 'prizes']);
  });

  it('flags what Sign-Ups cannot save', () => {
    expect(signUpErrors(EMPTY_SETTINGS).deadline).toBeTruthy();
    const closed = { ...EMPTY_SETTINGS, signUpAccess: 'closed' as const };
    expect(signUpErrors(closed)).toEqual({});
    expect(
      signUpErrors({ ...closed, signUpQuestions: [blankQuestion('a')] })
        .questions,
    ).toBeTruthy();
  });

  it('frees questions that depended on a retired one', () => {
    const follow = {
      ...blankQuestion('b'),
      dependsOnQuestionId: 'a',
      dependsOnEquals: 'true',
    };
    const [first, second] = retireQuestion([blankQuestion('a'), follow], 'a');
    expect(first.archived).toBe(true);
    expect(second.dependsOnQuestionId).toBeNull();
  });

  it('only flags a Discord invite that is not one', () => {
    const invite = (discord: string) =>
      discordErrors({ ...EMPTY_SETTINGS, discord }).invite;
    expect(invite('')).toBeUndefined();
    expect(invite('https://discord.gg/abc')).toBeUndefined();
    expect(invite('https://example.com/join')).toBeTruthy();
  });
});
