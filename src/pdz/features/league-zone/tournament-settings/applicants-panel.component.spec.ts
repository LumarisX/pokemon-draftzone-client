import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import { LeagueManageService } from '../league-manage/league-manage.service';
import { LeagueZoneService } from '../league-zone.service';
import { ApplicantsPanelComponent } from './applicants-panel.component';
import { DraftPoolValue, SignUpValue } from './settings-schema';
import { SignUpActionsService } from './signup-actions.service';
import { TournamentSettingsStore } from './tournament-settings.store';

function applicant(overrides: Partial<SignUpValue>): SignUpValue {
  return {
    id: null,
    applicationId: 'a1',
    intent: 'team',
    answers: [],
    teamId: null,
    teamSlug: null,
    logo: null,
    status: 'pending',
    departed: false,
    teamName: 'Vipers',
    coach: 'Misty',
    showdownName: 'mistyw',
    discordName: 'misty#1',
    timezone: 'UTC',
    experience: '',
    signedUpAt: '',
    discordConnected: true,
    inDiscordServer: false,
    hasDiscordRole: false,
    ...overrides,
  };
}

function pool(slug: string, name: string): DraftPoolValue {
  return {
    id: slug,
    slug,
    name,
    status: 'PRE_DRAFT',
    sequentialTurns: true,
    teams: [],
  } as unknown as DraftPoolValue;
}

describe('ApplicantsPanelComponent', () => {
  function render(
    signUps: SignUpValue[],
    options: { pools?: DraftPoolValue[]; guild?: string; phase?: string } = {},
  ) {
    const setSignUpChoice = jest.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideAuthStub(),
        SignUpActionsService,
        {
          provide: TournamentSettingsStore,
          useValue: {
            signUps: signal(signUps),
            pools: signal(options.pools ?? []),
            phase: signal(options.phase ?? 'signups'),
            saved: signal({
              discordGuildId: options.guild ?? '',
              discordCoachRoleId: '',
            }),
            applicantsDirtyCount: signal(0),
            stagedSignUpIds: signal(new Set<string>()),
            saving: signal(false),
            setSignUpChoice,
          },
        },
        {
          provide: LeagueZoneService,
          useValue: { leagueSlug: () => 'spring', tournamentSlug: () => 'one' },
        },
        { provide: LeagueManageService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(ApplicantsPanelComponent);
    fixture.detectChanges();
    return { fixture, setSignUpChoice };
  }

  function buttons(element: HTMLElement): HTMLButtonElement[] {
    return Array.from(element.querySelectorAll('button'));
  }

  it('links an applicant to their profile when it has an id', () => {
    const { fixture } = render([
      applicant({ applicationId: 'a1', profileId: 'a1b2c3d4e5f6a1b2c3d4e5f6' }),
      applicant({ applicationId: 'a2', coach: 'Brock' }),
    ]);
    const rows = Array.from(
      fixture.nativeElement.querySelectorAll('pdz-signup-row'),
    ) as HTMLElement[];
    expect(rows).toHaveLength(2);
    expect(
      rows[0].querySelector('.signup-row__coach')?.getAttribute('href'),
    ).toBe('/profile/a1b2c3d4e5f6a1b2c3d4e5f6');
    expect(rows[1].querySelector('a.signup-row__coach')).toBeNull();
  });

  it('accepts into the only pool with one click', () => {
    const { fixture, setSignUpChoice } = render([applicant({})], {
      pools: [pool('main', 'Main')],
    });
    const accept = buttons(fixture.nativeElement).find(
      (button) => button.textContent?.trim().endsWith('Accept'),
    );
    accept?.click();
    expect(setSignUpChoice).toHaveBeenCalledWith('a1', 'team:main');
  });

  it('offers only the sub pool once the roster is locked', () => {
    const { fixture } = render([applicant({})], {
      pools: [pool('main', 'Main')],
      phase: 'roster-locked',
    });
    const labels = buttons(fixture.nativeElement).map((button) =>
      button.textContent?.trim(),
    );
    expect(labels.some((label) => label?.endsWith('Accept'))).toBe(false);
    expect(labels).toContain('Add to Sub Pool');
  });

  it('offers one button per pool when there are several', () => {
    const { fixture, setSignUpChoice } = render([applicant({})], {
      pools: [pool('attack', 'Attack'), pool('defense', 'Defense')],
    });
    const defense = buttons(fixture.nativeElement).find(
      (button) => button.getAttribute('aria-label') === 'Accept Misty into Defense',
    );
    defense?.click();
    expect(setSignUpChoice).toHaveBeenCalledWith('a1', 'team:defense');
  });

  it('says nothing about Discord when the tournament has no server', () => {
    const { fixture } = render([applicant({ discordConnected: false })]);
    expect(fixture.nativeElement.querySelector('.signup-row__issue')).toBeNull();
  });

  it('says the applicant has no Discord rather than that they left the server', () => {
    const { fixture } = render([applicant({ discordConnected: false })], {
      guild: 'g1',
    });
    expect(
      fixture.nativeElement.querySelector('.signup-row__issue')?.textContent,
    ).toContain('No Discord account linked');
  });
});
