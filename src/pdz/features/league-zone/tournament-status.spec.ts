import { tournamentLinks, tournamentStatusText } from './tournament-status';

const NOW = new Date('2026-12-13T12:00:00Z').getTime();

describe('tournamentStatusText', () => {
  it('gives the deadline only while sign-ups are open', () => {
    expect(
      tournamentStatusText(
        { status: 'signups', signUpDeadline: '2026-12-20T12:00:00Z' },
        'en-US',
        NOW,
      ),
    ).toBe('Sign-ups close Dec 20');
    expect(
      tournamentStatusText(
        { status: 'upcoming', signUpDeadline: '2026-12-20T12:00:00Z' },
        'en-US',
        NOW,
      ),
    ).toBe('Sign-ups closed');
  });

  it('names a future draft once sign-ups close', () => {
    expect(
      tournamentStatusText(
        { status: 'upcoming', draftStart: '2027-01-05T12:00:00Z' },
        'en-US',
        NOW,
      ),
    ).toBe('Draft starts Jan 5');
  });
});

describe('tournamentLinks', () => {
  const base = ['/', 'leagues', 'pdbl', 'tournaments', 's4'];

  it('offers Sign Up only to someone with no team or application', () => {
    expect(
      tournamentLinks(base, { status: 'signups', teamSlug: null, applied: false }, null),
    ).toEqual({
      teamLink: null,
      manageLink: null,
      signUpLink: [...base, 'sign-up'],
      applied: false,
    });
    expect(
      tournamentLinks(base, { status: 'signups', teamSlug: null, applied: true }, null),
    ).toMatchObject({ signUpLink: null, applied: true });
  });

  it('links organizers to Manage and coaches to their team', () => {
    expect(
      tournamentLinks(base, { status: 'season', teamSlug: 'gyms', applied: false }, 'owner'),
    ).toEqual({
      teamLink: [...base, 'teams', 'gyms'],
      manageLink: [...base, 'manage'],
      signUpLink: null,
      applied: false,
    });
  });
});
