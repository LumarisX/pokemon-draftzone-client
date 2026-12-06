import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';
import { TierListCopyService } from './tier-list-copy.service';

describe('TierListCopyService', () => {
  const list = { slug: 'ou-tiers', name: 'OU Tiers' };
  let fork: jest.Mock;
  let error: jest.Mock;

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        { provide: TierListService, useValue: { fork } },
        { provide: ToastService, useValue: { error } },
      ],
    });
    return TestBed.inject(TierListCopyService);
  }

  beforeEach(() => {
    fork = jest.fn().mockReturnValue(of({ slug: 'new-copy' }));
    error = jest.fn();
  });

  it('copies the list to you without asking for an owner', async () => {
    const copied = await setup().copy(list);

    expect(fork).toHaveBeenCalledWith('ou-tiers', { name: 'OU Tiers (copy)' });
    expect(copied).toEqual({ slug: 'new-copy' });
  });

  it('shows the failure and returns nothing when the copy fails', async () => {
    fork.mockReturnValue(throwError(() => new Error('nope')));

    await expect(setup().copy(list)).resolves.toBeNull();
    expect(error).toHaveBeenCalled();
  });
});
