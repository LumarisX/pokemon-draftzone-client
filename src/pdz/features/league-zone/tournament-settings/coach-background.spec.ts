import { League } from '../league.interface';
import {
  backgroundSummary,
  dropLines,
  dropSummary,
  elsewhereSummary,
  lastSeasonResult,
} from './coach-background';

function background(
  overrides: Partial<League.CoachBackground> = {},
): League.CoachBackground {
  return {
    status: 'new',
    here: { seasons: 0, last: null },
    elsewhere: {
      seasons: 0,
      leagues: 0,
      wins: 0,
      losses: 0,
      titles: 0,
      best: null,
    },
    drops: { count: 0, of: 0, flagged: false, entries: [] },
    ...overrides,
  };
}

const LAST = {
  tournamentName: 'Season 3',
  tournamentSlug: 's3',
  leagueSlug: 'kanto',
  teamName: 'Owls',
  teamSlug: 'owls',
  inProgress: false,
  dropped: false,
  placement: { placement: 3, of: 12, champion: false },
  record: { wins: 6, losses: 4, draws: 0 },
};

describe('coach background text', () => {
  it('summarises new, new here and returning', () => {
    expect(backgroundSummary(background())).toBe('New to DraftZone');
    expect(
      backgroundSummary(
        background({
          status: 'new-here',
          elsewhere: { ...background().elsewhere, seasons: 6, leagues: 3 },
        }),
      ),
    ).toBe('New here · 6 seasons in 3 leagues');
    expect(
      backgroundSummary(
        background({ status: 'returning', here: { seasons: 1, last: LAST } }),
      ),
    ).toBe('Returning · 1 season here');
  });

  it('only mentions drops when there are some', () => {
    expect(dropSummary(background())).toBeNull();
    expect(
      dropSummary(
        background({ drops: { count: 2, of: 6, flagged: true, entries: [] } }),
      ),
    ).toBe('Dropped 2 of 6 seasons');
  });

  it('describes the last season here', () => {
    expect(lastSeasonResult(LAST)).toBe('3rd of 12 · 6–4');
    expect(
      lastSeasonResult({
        ...LAST,
        placement: { placement: 1, of: 12, champion: true },
      }),
    ).toBe('Champion · 6–4');
    expect(lastSeasonResult({ ...LAST, inProgress: true })).toBe('In progress');
    expect(lastSeasonResult({ ...LAST, dropped: true })).toBe('Dropped');
  });

  it('totals other leagues', () => {
    expect(elsewhereSummary(background())).toBe('No other leagues');
    expect(
      elsewhereSummary(
        background({
          elsewhere: {
            seasons: 6,
            leagues: 3,
            wins: 41,
            losses: 22,
            titles: 1,
            best: { placement: 1, of: 10 },
          },
        }),
      ),
    ).toBe('6 seasons in 3 leagues · 41–22 · 1 title · best 1st of 10');
  });

  it('names who ended each drop and when', () => {
    const lines = dropLines(
      background({
        drops: {
          count: 3,
          of: 5,
          flagged: true,
          entries: [
            {
              leagueName: 'Kanto',
              tournamentName: 'S2',
              phase: 'matches',
              source: 'coach',
              reason: 'Busy',
              droppedAt: '2026-05-01T00:00:00.000Z',
            },
            {
              leagueName: 'Johto',
              tournamentName: null,
              phase: 'drafting',
              source: 'organizer',
              reason: null,
              droppedAt: '2026-04-01T00:00:00.000Z',
            },
            {
              leagueName: 'Hoenn',
              tournamentName: 'S1',
              phase: null,
              source: null,
              reason: null,
              droppedAt: null,
            },
          ],
        },
      }),
    );
    expect(lines).toEqual([
      { where: 'Kanto · S2', what: 'Left mid-season', reason: 'Busy' },
      {
        where: 'Johto · Private tournament',
        what: 'Dropped by organizers during the draft',
        reason: null,
      },
      { where: 'Hoenn · S1', what: 'Dropped', reason: null },
    ]);
  });
});
