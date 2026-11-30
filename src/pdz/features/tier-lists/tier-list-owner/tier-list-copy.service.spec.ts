import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';
import { CopyTierListData } from './copy-tier-list-dialog.component';
import { TierListCopyService } from './tier-list-copy.service';
import { OwnerLeague, TierListOwnersService } from './tier-list-owners.service';

describe('TierListCopyService', () => {
  const list = { slug: 'ou-tiers', name: 'OU Tiers' };
  let leagues: OwnerLeague[];
  let fork: jest.Mock;
  let open: jest.Mock;
  let error: jest.Mock;

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        { provide: TierListService, useValue: { fork } },
        { provide: TierListOwnersService, useValue: { leagues: () => of(leagues) } },
        { provide: DialogService, useValue: { open } },
        { provide: ToastService, useValue: { error } },
      ],
    });
    return TestBed.inject(TierListCopyService);
  }

  beforeEach(() => {
    leagues = [];
    fork = jest.fn().mockReturnValue(of({ slug: 'new-copy' }));
    open = jest.fn().mockReturnValue({ closed: Promise.resolve({ slug: 'dialog-copy', league: 'pdbl' }) });
    error = jest.fn();
  });

  it('copies to you straight away when you run no league', async () => {
    const copied = await setup().copy(list);

    expect(fork).toHaveBeenCalledWith('ou-tiers', { name: 'OU Tiers (copy)' });
    expect(open).not.toHaveBeenCalled();
    expect(copied).toEqual({ slug: 'new-copy', league: undefined });
  });

  it('shows the failure and returns nothing when the straight copy fails', async () => {
    fork.mockReturnValue(throwError(() => new Error('nope')));

    await expect(setup().copy(list)).resolves.toBeNull();
    expect(error).toHaveBeenCalled();
  });

  it('asks for the owner when you run a league, and copies to the one chosen', async () => {
    leagues = [{ name: 'PDBL', leagueSlug: 'pdbl' }];

    const copied = await setup().copy(list);

    expect(fork).not.toHaveBeenCalled();
    expect(copied).toEqual({ slug: 'dialog-copy', league: 'pdbl' });
    const data = open.mock.calls[0][1].data as CopyTierListData;
    expect(data.leagues).toEqual(leagues);
    expect(data.name).toBe('OU Tiers (copy)');

    data.save('Mine', 'pdbl').subscribe();
    data.save('Mine', undefined).subscribe();
    expect(fork).toHaveBeenNthCalledWith(1, 'ou-tiers', { name: 'Mine', league: 'pdbl' });
    expect(fork).toHaveBeenNthCalledWith(2, 'ou-tiers', { name: 'Mine' });
  });

  it('returns nothing when the dialog is closed', async () => {
    leagues = [{ name: 'PDBL', leagueSlug: 'pdbl' }];
    open.mockReturnValue({ closed: Promise.resolve(undefined) });

    await expect(setup().copy(list)).resolves.toBeNull();
  });
});
