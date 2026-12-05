import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  ButtonColor,
  ButtonComponent,
  ButtonVariant,
} from '@pdz/shared/buttons/button/button.component';
import { DIALOG_DATA, DialogRef } from '../dialog/dialog.service';

export interface DialogChoice<T extends string = string> {
  value: T;
  label: string;
  color?: ButtonColor;
  variant?: ButtonVariant;
}

export interface ChoiceDialogData<T extends string = string> {
  message?: string;
  choices: DialogChoice<T>[];
}

@Component({
  selector: 'pdz-choice-dialog',
  imports: [ButtonComponent],
  template: `
    @if (data.message) {
      <p class="pdz-choice__message">{{ data.message }}</p>
    }
    <div class="pdz-dialog-actions">
      @for (choice of data.choices; track choice.value) {
        <button
          pdz-button
          [color]="choice.color ?? 'neutral'"
          [variant]="choice.variant ?? 'outlined'"
          (click)="ref.close(choice.value)"
        >
          {{ choice.label }}
        </button>
      }
    </div>
  `,
  styles: [
    `
      .pdz-choice__message {
        margin: 0;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoiceDialogComponent {
  protected readonly data = inject(DIALOG_DATA) as ChoiceDialogData;
  protected readonly ref = inject(DialogRef) as DialogRef<string>;
}
