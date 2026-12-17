import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { ApiError } from '@pdz/core/services/api-error';
import { RoleService, UserRole } from '@pdz/core/services/role.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { of, throwError } from 'rxjs';
import {
  AccountDescription,
  AccountMatch,
  AdminService,
} from '../admin.service';
import {
  AdminAccountsComponent,
  extractProfileId,
} from './admin-accounts.component';

const ID = 'a1b2c3d4e5f6a1b2c3d4e5f6';
const NEW_ID = 'b1b2c3d4e5f6a1b2c3d4e5f6';
const MY_ID = 'c1b2c3d4e5f6a1b2c3d4e5f6';

function description(
  overrides: Partial<AccountDescription> = {},
): AccountDescription {
  return {
    profileId: ID,
    displayName: 'Misty',
    roles: [],
    joined: '2025-01-01T00:00:00.000Z',
    lastLogin: '2026-11-01T00:00:00.000Z',
    locked: false,
    signInCount: 1,
    blockedSignInCount: 0,
    empty: false,
    footprint: [{ collection: 'drafts', count: 2 }],
    ...overrides,
  };
}

describe('extractProfileId', () => {
  it('accepts a bare id', () => {
    expect(extractProfileId(` ${ID} `)).toBe(ID);
  });

  it('pulls the id out of a pasted profile link', () => {
    expect(
      extractProfileId(`https://pokemondraftzone.com/profile/${ID}?x=1`),
    ).toBe(ID);
  });

  it('returns null when there is no id', () => {
    expect(extractProfileId('misty_w')).toBeNull();
  });
});

describe('AdminAccountsComponent', () => {
  let admin: Record<string, jest.Mock>;
  let confirm: jest.Mock;
  let toast: { success: jest.Mock; error: jest.Mock };

  async function render(
    options: {
      viewerRoles?: UserRole[];
      account?: AccountDescription;
      describe?: jest.Mock;
      matches?: AccountMatch[];
      confirmed?: boolean;
      params?: Record<string, string>;
    } = {},
  ) {
    const account = options.account ?? description();
    admin = {
      searchAccounts: jest.fn(() => of({ accounts: options.matches ?? [] })),
      describeAccount: options.describe ?? jest.fn(() => of(account)),
      setAccountRoles: jest.fn((_id: string, roles: UserRole[]) =>
        of({ roles }),
      ),
      lockAccount: jest.fn(() => of({ locked: true })),
      unlockAccount: jest.fn(() => of({ unlocked: true })),
      transferAccount: jest.fn(() => of({ transferred: true })),
      undoAccountTransfer: jest.fn(() => of({ undone: true })),
      undoAccountMerge: jest.fn(() => of({ undone: true })),
      resetDisplayName: jest.fn(() => of({ reset: true })),
    };
    confirm = jest.fn().mockResolvedValue(options.confirmed ?? true);
    toast = { success: jest.fn(), error: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(options.params ?? {}) },
          },
        },
        { provide: AdminService, useValue: admin },
        { provide: DialogService, useValue: { confirm } },
        { provide: ToastService, useValue: toast },
        {
          provide: RoleService,
          useValue: {
            me$: of({
              profileId: MY_ID,
              roles: options.viewerRoles ?? ['admin'],
            }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AdminAccountsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  async function settle(fixture: ComponentFixture<AdminAccountsComponent>) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function query<T extends HTMLElement>(
    fixture: ComponentFixture<AdminAccountsComponent>,
    selector: string,
  ): T {
    return fixture.nativeElement.querySelector(selector) as T;
  }

  function type(
    fixture: ComponentFixture<AdminAccountsComponent>,
    selector: string,
    value: string,
  ) {
    const field = query<HTMLInputElement>(fixture, selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  async function lookUp(
    fixture: ComponentFixture<AdminAccountsComponent>,
    value = ID,
  ) {
    type(fixture, 'input[name=profile]', value);
    query<HTMLButtonElement>(fixture, 'button[type="submit"]').click();
    await settle(fixture);
  }

  function roleBox(
    fixture: ComponentFixture<AdminAccountsComponent>,
    role: string,
  ): HTMLInputElement {
    return query<HTMLInputElement>(fixture, `input[data-role="${role}"]`);
  }

  function actionButton(
    fixture: ComponentFixture<AdminAccountsComponent>,
    action: string,
  ): HTMLButtonElement {
    return query<HTMLButtonElement>(fixture, `button[data-action="${action}"]`);
  }

  it('looks an account up from a pasted link', async () => {
    const fixture = await render();
    await lookUp(fixture, `https://example.com/profile/${ID}`);

    expect(admin['describeAccount']).toHaveBeenCalledWith(ID);
    expect(fixture.nativeElement.textContent).toContain('Misty');
    expect(fixture.nativeElement.textContent).toContain('drafts 2');
  });

  it('searches by name and loads the account picked from the results', async () => {
    const fixture = await render({
      matches: [
        {
          profileId: NEW_ID,
          displayName: 'Ash',
          discordUsername: 'ashk',
          joined: '2025-01-01T00:00:00.000Z',
          lastLogin: '2026-11-01T00:00:00.000Z',
        },
        {
          profileId: ID,
          displayName: 'Ash',
          discordUsername: null,
          joined: '2024-01-01T00:00:00.000Z',
          lastLogin: '2026-10-01T00:00:00.000Z',
        },
      ],
    });
    await lookUp(fixture, ' ash ');

    expect(admin['searchAccounts']).toHaveBeenCalledWith('ash');
    expect(admin['describeAccount']).not.toHaveBeenCalled();
    const rows = fixture.nativeElement.querySelectorAll(
      '.accounts__match',
    ) as NodeListOf<HTMLButtonElement>;
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('@ashk');

    rows[1].click();
    await settle(fixture);

    expect(admin['describeAccount']).toHaveBeenCalledWith(ID);
    expect(rows[1].getAttribute('aria-pressed')).toBe('true');
    expect(roleBox(fixture, 'tournament-creator')).not.toBeNull();
  });

  it('says so when no account matches', async () => {
    const fixture = await render({ matches: [] });
    await lookUp(fixture, 'nobody');

    expect(fixture.nativeElement.textContent).toContain(
      'No accounts match that.',
    );
  });

  it('asks for more than one letter', async () => {
    const fixture = await render();
    await lookUp(fixture, 'a');

    expect(admin['searchAccounts']).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'Enter a name, Discord username or profile link.',
    );
  });

  it('shows a missing account at the profile field', async () => {
    const notFound = new ApiError(
      new HttpErrorResponse({
        status: 404,
        error: { error: { message: 'No account has that profile' } },
      }),
    );
    const fixture = await render({
      describe: jest.fn(() => throwError(() => notFound)),
    });
    await lookUp(fixture);

    expect(fixture.nativeElement.textContent).toContain(
      'No account has that profile',
    );
    expect(roleBox(fixture, 'tournament-creator')).toBeNull();
  });

  it('lets an admin grant only Tournament Creator, once a note is given', async () => {
    const fixture = await render();
    await lookUp(fixture);

    expect(roleBox(fixture, 'tournament-creator').disabled).toBe(false);
    expect(roleBox(fixture, 'admin').disabled).toBe(true);
    expect(roleBox(fixture, 'dev').disabled).toBe(true);

    roleBox(fixture, 'tournament-creator').click();
    fixture.detectChanges();
    expect(actionButton(fixture, 'save-roles').disabled).toBe(true);

    type(fixture, 'textarea[name=note]', ' hosting beta ');
    expect(actionButton(fixture, 'save-roles').disabled).toBe(false);

    actionButton(fixture, 'save-roles').click();
    await settle(fixture);

    expect(admin['setAccountRoles']).toHaveBeenCalledWith(
      ID,
      ['tournament-creator'],
      'hosting beta',
    );
    expect(actionButton(fixture, 'save-roles').disabled).toBe(true);
  });

  it('lets an owner change admin and dev', async () => {
    const fixture = await render({ viewerRoles: ['owner'] });
    await lookUp(fixture);

    expect(roleBox(fixture, 'admin').disabled).toBe(false);
    expect(roleBox(fixture, 'dev').disabled).toBe(false);
  });

  it('locks your own account out of every change', async () => {
    const fixture = await render({
      viewerRoles: ['owner'],
      account: description({ profileId: MY_ID }),
    });
    await lookUp(fixture, MY_ID);

    expect(fixture.nativeElement.textContent).toContain(
      "You can't change your own account.",
    );
    expect(roleBox(fixture, 'tournament-creator').disabled).toBe(true);
    expect(actionButton(fixture, 'lock').disabled).toBe(true);
  });

  it("keeps an admin off another admin's account", async () => {
    const fixture = await render({
      account: description({ roles: ['admin'] }),
    });
    await lookUp(fixture);

    expect(fixture.nativeElement.textContent).toContain(
      'Only an owner can change an admin account.',
    );
    expect(roleBox(fixture, 'tournament-creator').disabled).toBe(true);
  });

  it('locks after the confirm and reloads the account', async () => {
    const fixture = await render();
    await lookUp(fixture);
    type(fixture, 'textarea[name=note]', 'stolen');

    actionButton(fixture, 'lock').click();
    await settle(fixture);

    expect(confirm).toHaveBeenCalledWith(
      'Lock Account',
      expect.objectContaining({ confirmColor: 'danger' }),
    );
    expect(admin['lockAccount']).toHaveBeenCalledWith(ID, 'stolen');
    expect(admin['describeAccount']).toHaveBeenCalledTimes(2);
  });

  it('does nothing when the confirm is declined', async () => {
    const fixture = await render({ confirmed: false });
    await lookUp(fixture);
    type(fixture, 'textarea[name=note]', 'stolen');

    actionButton(fixture, 'reset-name').click();
    await settle(fixture);

    expect(admin['resetDisplayName']).not.toHaveBeenCalled();
  });

  it('transfers the new account sign-in onto the one looked up', async () => {
    const fixture = await render();
    await lookUp(fixture);
    type(fixture, 'textarea[name=note]', 'lost discord');
    type(fixture, 'input[name=newAccount]', `https://x.com/profile/${NEW_ID}`);

    actionButton(fixture, 'transfer').click();
    await settle(fixture);

    expect(admin['transferAccount']).toHaveBeenCalledWith(
      NEW_ID,
      ID,
      'lost discord',
    );
  });

  it('opens the account named in the link', async () => {
    await render({ params: { account: NEW_ID } });

    expect(admin['describeAccount']).toHaveBeenCalledWith(NEW_ID);
  });

  it('shows a failed action as a toast', async () => {
    const fixture = await render();
    admin['undoAccountMerge'].mockReturnValue(
      throwError(
        () =>
          new ApiError(
            new HttpErrorResponse({
              status: 404,
              error: { error: { message: 'Nothing to undo' } },
            }),
          ),
      ),
    );
    await lookUp(fixture);
    type(fixture, 'textarea[name=note]', 'n');

    actionButton(fixture, 'undo-merge').click();
    await settle(fixture);

    expect(toast.error).toHaveBeenCalledWith('Nothing to undo');
  });
});
