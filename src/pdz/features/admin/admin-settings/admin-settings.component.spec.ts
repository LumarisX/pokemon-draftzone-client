import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { of, throwError } from 'rxjs';
import {
  AdminSettingsComponent,
  channelIdFrom,
} from './admin-settings.component';
import { AdminSettings, AdminSettingsService } from './admin-settings.service';

const NEW_CHANNEL = '333333333333333333';
const LOADED: AdminSettings = {
  settings: {
    errorChannelId: '111111111111111111',
    summaryChannelId: '',
    leagueAdChannelId: '222222222222222222',
    tournamentCreation: 'beta',
    maxActiveTournaments: 3,
  },
  discordOnline: true,
  channels: {
    errorChannelId: {
      name: 'errors',
      server: 'DraftZone',
      problem: 'The bot is missing View Channel there.',
    },
    summaryChannelId: null,
    leagueAdChannelId: { name: 'ads', server: 'DraftZone', problem: null },
  },
};

describe('AdminSettingsComponent', () => {
  let service: { load: jest.Mock; save: jest.Mock; sendTest: jest.Mock };
  let toast: { success: jest.Mock; error: jest.Mock };
  let confirm: jest.Mock;
  let fixture: ComponentFixture<AdminSettingsComponent>;

  const text = () => fixture.nativeElement.textContent as string;
  const button = (label: string) =>
    [...fixture.nativeElement.querySelectorAll('button')].find(
      (el: HTMLElement) => el.textContent?.includes(label),
    ) as HTMLButtonElement | undefined;

  async function type(name: string, value: string) {
    const input = fixture.nativeElement.querySelector(
      `input[name="${name}"]`,
    ) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    service = {
      load: jest.fn(() => of(LOADED)),
      save: jest.fn((changes) =>
        of({ ...LOADED, settings: { ...LOADED.settings, ...changes } }),
      ),
      sendTest: jest.fn(() => of({ sent: false })),
    };
    toast = { success: jest.fn(), error: jest.fn() };
    confirm = jest.fn().mockResolvedValue(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AdminSettingsService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: DialogService, useValue: { confirm } },
      ],
    });
    fixture = TestBed.createComponent(AdminSettingsComponent);
    await settle();
  });

  it('names each channel and says when the bot is blocked', () => {
    expect(text()).toContain('#ads in DraftZone');
    expect(text()).toContain('The bot is missing View Channel there.');
    expect(button('Save Changes')).toBeUndefined();
  });

  it('saves only the changed channel, from a pasted link', async () => {
    await type(
      'errorChannelId',
      `https://discord.com/channels/444444444444444444/${NEW_CHANNEL}`,
    );
    button('Save Changes')!.click();
    await settle();

    expect(service.save).toHaveBeenCalledWith({ errorChannelId: NEW_CHANNEL });
    expect(button('Save Changes')).toBeUndefined();
  });

  it('can save another setting while a saved channel is broken', async () => {
    await type('maxActiveTournaments', '5');
    button('Save Changes')!.click();

    expect(service.save).toHaveBeenCalledWith({ maxActiveTournaments: 5 });
  });

  it.each(['0', '2.5', ''])('refuses a limit of "%s"', async (value) => {
    await type('maxActiveTournaments', value);

    expect(text()).toContain('Enter a whole number from 1 to 100.');
    expect(button('Save Changes')!.disabled).toBe(true);
  });

  it('shows a save failure and keeps the change', async () => {
    service.save.mockReturnValue(throwError(() => new Error('offline')));
    await type('errorChannelId', NEW_CHANNEL);
    button('Save Changes')!.click();
    await settle();

    expect(text()).toContain('Could not save the site settings.');
    expect(button('Save Changes')).toBeDefined();
  });

  it('says when a test message was not posted', () => {
    button('Send Test')!.click();

    expect(service.sendTest).toHaveBeenCalledWith('errorChannelId');
    expect(toast.error).toHaveBeenCalledWith(
      'The bot could not post in that channel.',
    );
  });

  it('asks before leaving with unsaved changes', async () => {
    await expect(fixture.componentInstance.canDeactivate()).resolves.toBe(true);
    await type('errorChannelId', NEW_CHANNEL);
    await expect(fixture.componentInstance.canDeactivate()).resolves.toBe(
      false,
    );
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it('reads an ID from a link or plain text', () => {
    expect(channelIdFrom(` ${NEW_CHANNEL} `)).toBe(NEW_CHANNEL);
  });
});
