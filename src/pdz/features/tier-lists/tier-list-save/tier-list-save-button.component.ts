import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SaveableTierList, TierListSaveService } from './tier-list-save.service';

@Component({
  selector: 'pdz-tier-list-save-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent],
  template: `
    @if (labelled()) {
      <button
        pdz-button
        variant="outlined"
        [color]="saved() ? 'primary' : 'neutral'"
        [icon]="saved() ? 'bookmark' : 'bookmark_add'"
        [loading]="busy()"
        [attr.aria-pressed]="saved()"
        aria-label="Save this tier list"
        (click)="saves.toggle(list())"
      >
        {{ saved() ? 'Saved' : 'Save' }}
      </button>
    } @else {
      <button
        pdz-button
        iconOnly
        size="sm"
        variant="ghost"
        [color]="saved() ? 'primary' : 'neutral'"
        [icon]="saved() ? 'bookmark' : 'bookmark_add'"
        [loading]="busy()"
        [attr.aria-pressed]="saved()"
        [attr.aria-label]="'Save ' + name()"
        (click)="saves.toggle(list())"
      ></button>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
    }
  `,
})
export class TierListSaveButtonComponent {
  protected readonly saves = inject(TierListSaveService);

  readonly list = input.required<SaveableTierList>();
  readonly name = input('this tier list');
  readonly labelled = input(false, { transform: booleanAttribute });

  protected readonly saved = computed(() => this.saves.isSaved(this.list()));
  protected readonly busy = computed(() => this.saves.isBusy(this.list().slug));
}
