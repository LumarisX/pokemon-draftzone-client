import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';
import { ONLY_YOU, ShareDialogData, TierListShareComponent } from './tier-list-share.component';

type Internals = {
  editors: { set(value: string): void };
  leagues(): { slug: string; name: string }[];
  privateHint(): string;
  save(): void;
  copyLink(): Promise<void>;
};

describe('TierListShareComponent', () => {
  const kanto = { slug: 'kanto', name: 'Kanto League' };
  let updateSettings: jest.Mock;
  let close: jest.Mock;
  let getOwnedLeagues: jest.Mock;
  let toasts: { error: jest.Mock; success: jest.Mock };

  function open(data: Partial<ShareDialogData> = {}): {
    fixture: ComponentFixture<TierListShareComponent>;
    share: Internals;
  } {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DIALOG_DATA,
          useValue: { slug: 'ou', visibility: 'private', editableBy: null, inTournament: false, ...data },
        },
        { provide: DialogRef, useValue: { close } },
        { provide: TierListService, useValue: { updateSettings } },
        { provide: LeagueZoneService, useValue: { getOwnedLeagues } },
        { provide: ToastService, useValue: toasts },
      ],
    });
    const fixture = TestBed.createComponent(TierListShareComponent);
    fixture.detectChanges();
    return { fixture, share: fixture.componentInstance as unknown as Internals };
  }

  beforeEach(() => {
    updateSettings = jest.fn().mockReturnValue(of({}));
    close = jest.fn();
    toasts = { error: jest.fn(), success: jest.fn() };
    getOwnedLeagues = jest.fn().mockReturnValue(
      of({
        leagues: [
          { name: 'Kanto League', leagueSlug: 'kanto', role: 'organizer' },
          { name: 'Johto League', leagueSlug: 'johto' },
        ],
      }),
    );
  });

  it('turns editing on for a league you run, leaving visibility alone', () => {
    const { share } = open();
    expect(share.leagues()).toEqual([kanto]);
    expect(share.privateHint()).toBe('Only you.');

    share.editors.set('kanto');
    expect(share.privateHint()).toContain('Kanto League');
    share.save();

    expect(updateSettings).toHaveBeenCalledWith({ editableBy: 'kanto' }, 'ou');
    expect(close).toHaveBeenCalledWith({ visibility: 'private', editableBy: kanto });
  });

  it('can turn editing off for a league you no longer run', () => {
    getOwnedLeagues.mockReturnValue(of({ leagues: [] }));
    const { share } = open({ editableBy: kanto });
    expect(share.leagues()).toEqual([kanto]);

    share.editors.set(ONLY_YOU);
    share.save();

    expect(updateSettings).toHaveBeenCalledWith({ editableBy: null }, 'ou');
    expect(close).toHaveBeenCalledWith({ visibility: 'private', editableBy: null });
  });

  it('says a tournament still shows a private list it uses', () => {
    const { share } = open({ inTournament: true });
    expect(share.privateHint()).toBe('Only you. Tournaments using it still show it.');
  });

  it('copies the link, and says so when the browser refuses', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { share } = open({ visibility: 'unlisted' });

    await share.copyLink();
    expect(writeText).toHaveBeenCalledWith(`${location.origin}/tier-lists/ou`);
    expect(toasts.success).toHaveBeenCalled();

    writeText.mockRejectedValue(new Error('denied'));
    await share.copyLink();
    expect(toasts.error).toHaveBeenCalledWith('Could not copy the link.');
  });

  it('hides the choice when you run no league, or they fail to load', () => {
    getOwnedLeagues.mockReturnValue(throwError(() => new Error('down')));
    const { fixture } = open();
    expect(fixture.nativeElement.textContent).not.toContain('Who Can Edit');
  });
});
