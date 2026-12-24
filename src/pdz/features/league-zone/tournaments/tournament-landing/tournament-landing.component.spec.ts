import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@pdz/core/services/auth0.service';
import { DataService } from '@pdz/core/services/data.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { EMPTY, of, throwError } from 'rxjs';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { TournamentLandingComponent } from './tournament-landing.component';

type View = {
  application: () => string | null;
  withdrawBlocked: () => string | null;
  dropped: () => boolean;
  profile: () => League.CoachProfile | null;
  withdraw(): Promise<void>;
  rejoin(): void;
};

function profile(
  overrides: Partial<League.CoachProfile> = {},
): League.CoachProfile {
  return {
    name: 'Ash',
    gameName: 'AshK',
    discordName: 'ash',
    timezone: 'UTC',
    teamName: 'Team Rocket',
    status: 'pending',
    signedUpAt: new Date(),
    inDiscordServer: false,
    ...overrides,
  };
}

describe('TournamentLandingComponent sign-up withdrawal', () => {
  let service: Record<string, unknown>;
  let toast: { error: jest.Mock };
  let confirm: jest.Mock;

  function setup(
    coach: League.CoachProfile | null,
    phase = 'signups',
  ): View {
    service = {
      leagueSlug: signal('spring'),
      tournamentSlug: signal('cup'),
      getLeagueInfo: jest.fn().mockReturnValue(of({ phase })),
      getLeague: jest.fn().mockReturnValue(of({ name: 'Spring League' })),
      getStandings: jest.fn().mockReturnValue(of(null)),
      getTeamsByPool: jest.fn().mockReturnValue(of({ pools: [] })),
      getDraftOverview: jest.fn().mockReturnValue(of({ pools: [] })),
      getCoachData: jest.fn().mockReturnValue(of(coach)),
      withdrawSignUp: jest.fn().mockReturnValue(of({ message: 'ok' })),
      rejoinTournament: jest
        .fn()
        .mockReturnValue(of({ message: 'ok', status: 'pending' })),
    };
    toast = { error: jest.fn() };
    confirm = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [TournamentLandingComponent],
      providers: [
        { provide: LeagueZoneService, useValue: service },
        { provide: AuthService, useValue: { isAuthenticated$: of(true) } },
        {
          provide: EventStreamService,
          useValue: { on: () => EMPTY, reconnected: () => EMPTY },
        },
        {
          provide: DataService,
          useValue: { getFormats: () => of([]), getRulesets: () => of([]) },
        },
        { provide: DialogService, useValue: { confirm } },
        { provide: ToastService, useValue: toast },
      ],
    });
    TestBed.overrideTemplate(TournamentLandingComponent, '');

    const fixture = TestBed.createComponent(TournamentLandingComponent);
    fixture.detectChanges();
    return fixture.componentInstance as unknown as View;
  }

  it.each([
    ['pending', 'Applied'],
    ['waitlisted', 'Waitlisted'],
  ])('shows a %s applicant their status', (status, label) => {
    expect(setup(profile({ status })).application()).toBe(label);
  });

  it('shows nothing to a coach with a team or a denied applicant', () => {
    expect(
      setup(profile({ status: 'approved', teamId: 't1' })).application(),
    ).toBeNull();
    TestBed.resetTestingModule();
    expect(setup(profile({ status: 'denied' })).application()).toBeNull();
  });

  it('blocks withdrawing once sign-ups are over', () => {
    expect(setup(profile(), 'signups').withdrawBlocked()).toBeNull();
    TestBed.resetTestingModule();
    expect(setup(profile(), 'drafting').withdrawBlocked()).toBeTruthy();
  });

  it('withdraws after confirming and clears the status', async () => {
    const view = setup(profile());

    await view.withdraw();

    expect(service['withdrawSignUp']).toHaveBeenCalled();
    expect(view.profile()).toBeNull();
    expect(view.application()).toBeNull();
  });

  it('does nothing when the confirm is dismissed', async () => {
    const view = setup(profile());
    confirm.mockResolvedValue(false);

    await view.withdraw();

    expect(service['withdrawSignUp']).not.toHaveBeenCalled();
    expect(view.application()).toBe('Applied');
  });

  it('shows a coach who left their status and lets them ask to rejoin', () => {
    const view = setup(
      profile({ status: 'dropped', teamId: 't1', canRejoin: true }),
    );

    expect(view.dropped()).toBe(true);
    expect(view.application()).toBeNull();

    view.rejoin();

    expect(service['rejoinTournament']).toHaveBeenCalled();
    expect(view.application()).toBe('Applied');
    expect(view.dropped()).toBe(false);
  });

  it('puts a withdrawn rejoin back to dropped instead of clearing the team', async () => {
    const view = setup(profile({ status: 'pending', teamId: 't1' }));

    await view.withdraw();

    expect(view.dropped()).toBe(true);
    expect(view.profile()?.canRejoin).toBe(true);
  });

  it('keeps the status and says why when the server refuses', async () => {
    const view = setup(profile());
    (service['withdrawSignUp'] as jest.Mock).mockReturnValue(
      throwError(() => new Error('nope')),
    );

    await view.withdraw();

    expect(toast.error).toHaveBeenCalled();
    expect(view.application()).toBe('Applied');
  });
});
