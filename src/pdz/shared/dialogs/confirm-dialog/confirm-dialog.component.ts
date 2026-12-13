import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  ButtonColor,
  ButtonComponent,
} from '@pdz/shared/buttons/button/button.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { DIALOG_DATA, DialogRef } from '../dialog/dialog.service';

let nextPromptId = 0;

export interface ConfirmDialogData {
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: ButtonColor;
  confirmPhrase?: string;
}

@Component({
  selector: 'pdz-confirm-dialog',
  imports: [ButtonComponent, FieldComponent, InputDirective],
  template: `
    <div class="pdz-confirm">
      @if (data.message) {
        <p class="pdz-confirm__message">{{ data.message }}</p>
      }
      @if (data.confirmPhrase; as phrase) {
        <p class="pdz-confirm__prompt" [id]="promptId">
          Type <strong class="pdz-confirm__phrase">{{ phrase }}</strong> to
          confirm
        </p>
        <label
          pdz-field
          [error]="mismatch() ? 'Type it exactly as shown.' : undefined"
        >
          <input
            pdz-input
            type="text"
            autocomplete="off"
            [attr.aria-labelledby]="promptId"
            [value]="typed()"
            (input)="onType($event)"
            (keydown.enter)="accept()"
          />
        </label>
      }
    </div>
    <div class="pdz-dialog-actions">
      <button
        pdz-button
        variant="outlined"
        color="neutral"
        (click)="ref.close(false)"
      >
        {{ data.cancelLabel ?? 'Cancel' }}
      </button>
      <button
        pdz-button
        [color]="data.confirmColor ?? 'primary'"
        (click)="accept()"
      >
        {{ data.confirmLabel ?? 'Confirm' }}
      </button>
    </div>
  `,
  styles: [
    `
      @use 'pdz-theming' as pdz;

      .pdz-confirm {
        display: flex;
        flex-direction: column;
        gap: pdz.layout(stack);
      }

      .pdz-confirm__message {
        margin: 0;
      }

      .pdz-confirm__prompt {
        margin: 0;
        @include pdz.text(body-sm);
      }

      .pdz-confirm__phrase {
        padding: pdz.space(3xs) pdz.space(xs);
        border-radius: pdz.shape(corner-xs);
        background: pdz.color(inset);
        color: pdz.color(on-surface);
        font-weight: pdz.font-weight(semibold);
        white-space: pre-wrap;
        user-select: all;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  protected readonly data = (inject(DIALOG_DATA) ?? {}) as ConfirmDialogData;
  protected readonly ref = inject(DialogRef) as DialogRef<boolean>;
  protected readonly promptId = `pdz-confirm-prompt-${nextPromptId++}`;
  protected readonly typed = signal('');
  protected readonly mismatch = signal(false);

  protected onType(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
    this.mismatch.set(false);
  }

  protected accept(): void {
    const phrase = this.data.confirmPhrase;
    if (phrase && this.typed().trim() !== phrase.trim()) {
      this.mismatch.set(true);
      return;
    }
    this.ref.close(true);
  }
}
