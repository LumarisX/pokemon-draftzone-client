import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { NEVER, of } from 'rxjs';
import { LeagueTeamComponent } from './league-team.component';

function team(overrides: Partial<League.LeagueTeam> = {}): League.LeagueTeam {
  return {
    id: 't1',
    slug: 'vipers',
    name: 'Viridian Vipers',
    coach: 'Misty',
    draft: [],
    picks: [],
    isCoach: false,
    pointTotal: 100,
    ...overrides,
  };
}

function render(
  data: League.LeagueTeam,
  methods: Record<string, unknown> = {},
  providers: Provider[] = [],
) {
  const stub = new Proxy(
    {
      leagueSlug: () => 'spring',
      tournamentSlug: () => 'one',
      listStages: () => of([]),
      getTeam: () => of(data),
      ...methods,
    } as Record<string, unknown>,
    { get: (target, key: string) => target[key] ?? (() => NEVER) },
  );

  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideAuthStub(),
      ...providers,
      { provide: LeagueZoneService, useValue: stub },
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({ teamSlug: 'vipers' })),
          snapshot: { paramMap: convertToParamMap({ teamSlug: 'vipers' }) },
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(LeagueTeamComponent);
  fixture.detectChanges();
  return fixture;
}

describe('LeagueTeamComponent coach line', () => {
  it('links the coach name to their profile', () => {
    const fixture = render(team({ coachProfileId: 'a1b2c3d4e5f6a1b2c3d4e5f6' }));
    const link = fixture.nativeElement.querySelector(
      '.team-header__coach a.team-header__coach-name',
    );
    expect(link.textContent.trim()).toBe('Misty');
    expect(link.getAttribute('href')).toBe('/profile/a1b2c3d4e5f6a1b2c3d4e5f6');
  });

  it('shows the coach name as plain text without a profile', () => {
    const fixture = render(team());
    const line = fixture.nativeElement.querySelector('.team-header__coach');
    expect(line.textContent).toContain('Misty');
    expect(line.querySelector('a.team-header__coach-name')).toBeNull();
  });

  it('shows the coach Discord name with the Discord icon when it is sent', () => {
    const fixture = render(team({ coachDiscordName: 'misty_w' }));
    const discord = fixture.nativeElement.querySelector(
      '.team-header__coach .team-header__discord',
    );
    expect(discord.textContent).toContain('misty_w');
    expect(discord.querySelector('pdz-icon')).not.toBeNull();
  });

  it('shows no Discord line when the name is not sent', () => {
    const fixture = render(team());
    expect(
      fixture.nativeElement.querySelector('.team-header__discord'),
    ).toBeNull();
  });
});

describe('LeagueTeamComponent leaving', () => {
  type View = {
    leaveTournament(): Promise<void>;
    teamData: () => League.LeagueTeam | null;
  };

  function setup(result: { reason: string } | undefined) {
    const leaveTournament = jest
      .fn()
      .mockReturnValue(of({ message: 'ok' }));
    const fixture = render(
      team({ isCoach: true, canLeave: true }),
      { leaveTournament },
      [
        {
          provide: DialogService,
          useValue: { open: () => ({ closed: Promise.resolve(result) }) },
        },
        { provide: ToastService, useValue: { error: jest.fn() } },
      ],
    );
    return {
      fixture,
      leaveTournament,
      view: fixture.componentInstance as unknown as View,
    };
  }

  it('leaves with the reason and marks the team dropped', async () => {
    const { fixture, leaveTournament, view } = setup({ reason: 'Moving' });

    await view.leaveTournament();
    fixture.detectChanges();

    expect(leaveTournament).toHaveBeenCalledWith('Moving');
    expect(view.teamData()?.dropped).toBe(true);
    expect(view.teamData()?.canLeave).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Dropped');
  });

  it('stays when the dialog is dismissed', async () => {
    const { leaveTournament, view } = setup(undefined);

    await view.leaveTournament();

    expect(leaveTournament).not.toHaveBeenCalled();
    expect(view.teamData()?.dropped).toBeFalsy();
  });
});
