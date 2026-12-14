import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { ApiError } from '@pdz/core/services/api-error';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { Observable, of, throwError } from 'rxjs';
import { LeagueZoneService } from '../league-zone.service';
import { League } from '../league.interface';
import { LeagueOrganizersComponent } from './league-organizers.component';

const OWNER: League.LeagueOrganizer = {
  sub: 'auth0|oak',
  name: 'Oak',
  isOwner: true,
  isYou: true,
};

function organizers(
  overrides: Partial<League.LeagueOrganizers> = {},
): League.LeagueOrganizers {
  return {
    canEdit: true,
    organizers: [
      OWNER,
      { sub: 'auth0|brock', name: 'Brock', isOwner: false, isYou: false },
    ],
    invites: [],
    ...overrides,
  };
}

describe('LeagueOrganizersComponent', () => {
  let service: Record<string, jest.Mock>;
  let navigate: jest.Mock;

  function setup(
    result: Observable<League.LeagueOrganizers> = of(organizers()),
  ) {
    navigate = jest.fn();
    service = {
      getLeague: jest.fn().mockReturnValue(of({ name: 'Spring League' })),
      getLeagueOrganizers: jest.fn().mockReturnValue(result),
      createOrganizerInvite: jest.fn().mockReturnValue(
        of({ ...organizers(), created: { id: 'invite1', token: 'secret' } }),
      ),
      removeOrganizer: jest.fn().mockReturnValue(of({ left: true })),
    };

    TestBed.configureTestingModule({
      imports: [LeagueOrganizersComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ leagueSlug: 'spring' }) },
          },
        },
        { provide: LeagueZoneService, useValue: service },
        { provide: DialogService, useValue: { confirm: async () => true } },
        {
          provide: ToastService,
          useValue: { success: jest.fn(), error: jest.fn() },
        },
        { provide: Router, useValue: { navigate } },
      ],
    });

    const fixture = TestBed.createComponent(LeagueOrganizersComponent);
    fixture.detectChanges();
    return {
      fixture,
      component: fixture.componentInstance as unknown as {
        state: () => string;
        createdLink: () => { url: string } | null;
        inviteName: { set(value: string): void };
        createInvite(): void;
        remove(organizer: League.LeagueOrganizer): Promise<void>;
        makeOwner(organizer: League.LeagueOrganizer): Promise<void>;
      },
    };
  }

  it('shows the owner the whole list and the invite form', () => {
    const { fixture } = setup();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Invite by Link');
    expect(text).toContain('Oak');
    expect(text).toContain('Brock');
  });

  it('never offers to remove the owner', () => {
    const { fixture } = setup();
    const removeLabels = Array.from(
      fixture.nativeElement.querySelectorAll('button[aria-label^="Remove"]'),
    ).map((element) => (element as HTMLElement).getAttribute('aria-label'));
    expect(removeLabels).toEqual(['Remove Brock']);
  });

  it('links an organizer to their profile when it has an id', () => {
    const { fixture } = setup(
      of(
        organizers({
          organizers: [
            { ...OWNER, isYou: false },
            {
              sub: 'auth0|brock',
              name: 'Brock',
              profileId: 'a1b2c3d4e5f6a1b2c3d4e5f6',
              isOwner: false,
              isYou: false,
            },
          ],
        }),
      ),
    );
    const links = Array.from(
      fixture.nativeElement.querySelectorAll('a.person__link'),
    ).map((element) => (element as HTMLElement).textContent?.trim());
    expect(links).toEqual(['Brock']);
  });

  it('hides the invite form from an organizer who is not the owner', () => {
    const { fixture } = setup(of(organizers({ canEdit: false })));
    expect(fixture.nativeElement.textContent).not.toContain('Invite by Link');
  });

  it('shows no-access to someone outside the league', () => {
    const { component } = setup(
      throwError(
        () =>
          new ApiError(
            new HttpErrorResponse({ status: 403, statusText: 'Forbidden' }),
          ),
      ),
    );
    expect(component.state()).toBe('forbidden');
  });

  it('builds the invite link from the one-time token', () => {
    const { component } = setup();

    component.createInvite();

    expect(service['createOrganizerInvite']).toHaveBeenCalledWith('spring');
    expect(component.createdLink()?.url).toContain(
      '/leagues/spring/organizer-invite?token=secret',
    );
  });

  it('sends an organizer who leaves back to the league', async () => {
    const me: League.LeagueOrganizer = {
      sub: 'auth0|me',
      name: 'Me',
      isOwner: false,
      isYou: true,
    };
    const { component } = setup(
      of(
        organizers({
          canEdit: false,
          organizers: [{ ...OWNER, isYou: false }, me],
        }),
      ),
    );

    await component.remove(me);

    expect(navigate).toHaveBeenCalledWith(['/', 'leagues', 'spring']);
  });

  it('offers Make Owner only to the owner, on organizer rows', () => {
    const owner = setup();
    expect(owner.fixture.nativeElement.textContent).toContain('Make Owner');

    TestBed.resetTestingModule();
    const organizer = setup(of(organizers({ canEdit: false })));
    expect(organizer.fixture.nativeElement.textContent).not.toContain(
      'Make Owner',
    );
  });

  it('hands ownership over and shows the list from the new owner', async () => {
    const { fixture, component } = setup();
    service['transferLeagueOwnership'] = jest.fn().mockReturnValue(
      of(
        organizers({
          canEdit: false,
          organizers: [
            { sub: 'auth0|brock', name: 'Brock', isOwner: true, isYou: false },
            { ...OWNER, isOwner: false },
          ],
        }),
      ),
    );

    await component.makeOwner(organizers().organizers[1]);
    fixture.detectChanges();

    expect(service['transferLeagueOwnership']).toHaveBeenCalledWith(
      'spring',
      'auth0|brock',
    );
    expect(fixture.nativeElement.textContent).not.toContain('Invite by Link');
    expect(fixture.nativeElement.textContent).not.toContain('Make Owner');
  });
});
