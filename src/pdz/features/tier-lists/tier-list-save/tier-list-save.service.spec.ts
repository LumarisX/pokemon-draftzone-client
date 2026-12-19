import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TierListService } from '../tier-list.service';
import { TierListSaveService } from './tier-list-save.service';

describe('TierListSaveService', () => {
  const list = { slug: 'house-rules', saved: false };
  let tierLists: { saveForLater: jest.Mock; unsave: jest.Mock };
  let toasts: { error: jest.Mock };
  let saves: TierListSaveService;

  beforeEach(() => {
    tierLists = {
      saveForLater: jest.fn(() => of({ saved: true })),
      unsave: jest.fn(() => of({ saved: false })),
    };
    toasts = { error: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: TierListService, useValue: tierLists },
        { provide: ToastService, useValue: toasts },
      ],
    });
    saves = TestBed.inject(TierListSaveService);
  });

  it('saves a list, then takes it back out', async () => {
    expect(await saves.toggle(list)).toBe(true);
    expect(saves.isSaved(list)).toBe(true);

    expect(await saves.toggle(list)).toBe(true);
    expect(tierLists.unsave).toHaveBeenCalledWith('house-rules');
    expect(saves.isSaved(list)).toBe(false);
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it('leaves the list as it was and says so when saving fails', async () => {
    tierLists.saveForLater.mockReturnValue(throwError(() => new Error('down')));

    expect(await saves.toggle(list)).toBe(false);
    expect(saves.isSaved(list)).toBe(false);
    expect(saves.isBusy('house-rules')).toBe(false);
    expect(toasts.error).toHaveBeenCalledTimes(1);
  });
});
