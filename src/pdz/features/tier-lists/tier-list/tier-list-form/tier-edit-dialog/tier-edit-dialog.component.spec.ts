import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { provideAuthStub } from '@pdz/core/testing/auth-stub';
import {
  TierDialogData,
  TierEditDialogComponent,
} from './tier-edit-dialog.component';

describe('TierEditDialogComponent', () => {
  let fixture: ComponentFixture<TierEditDialogComponent>;
  let element: HTMLElement;
  const close = jest.fn();

  function render(data: TierDialogData): void {
    close.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideAuthStub(),
        { provide: DIALOG_DATA, useValue: data },
        { provide: DialogRef, useValue: { close } },
      ],
    });
    fixture = TestBed.createComponent(TierEditDialogComponent);
    fixture.detectChanges();
    element = fixture.nativeElement;
  }

  const submit = () =>
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
  const deleteButton = () =>
    element.querySelector<HTMLButtonElement>('.tier-dialog__delete');

  it('returns the position with the edited tier', () => {
    render({ tier: { name: 'A', cost: 5 }, existing: ['S', 'B'], position: 1 });
    expect(element.querySelector('pdz-select')).not.toBeNull();
    submit();
    expect(close).toHaveBeenCalledWith({
      tiers: [{ name: 'A', cost: 5 }],
      position: 1,
    });
  });

  it('saves a tier with no cost', () => {
    render({ tier: { name: 'A' }, existing: [], position: 0 });
    submit();
    expect(close).toHaveBeenCalledWith({
      tiers: [{ name: 'A', cost: undefined }],
    });
  });

  it('has no position to pick for the only tier', () => {
    render({ tier: { name: 'A', cost: 5 }, existing: [], position: 0 });
    expect(element.querySelector('pdz-select')).toBeNull();
  });

  it('has no position or delete when adding', () => {
    render({ existing: ['S'] });
    expect(element.querySelector('pdz-select')).toBeNull();
    expect(deleteButton()).toBeNull();
  });

  it('stays open when the delete is not confirmed', async () => {
    const remove = jest.fn().mockResolvedValue(false);
    render({ tier: { name: 'A', cost: 5 }, position: 0, remove });
    deleteButton()!.click();
    await fixture.whenStable();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();

    remove.mockResolvedValue(true);
    deleteButton()!.click();
    await fixture.whenStable();
    expect(close).toHaveBeenCalledWith();
  });
});
