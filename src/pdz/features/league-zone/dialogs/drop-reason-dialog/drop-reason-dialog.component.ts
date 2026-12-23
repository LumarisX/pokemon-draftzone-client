import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';

export interface DropReasonDialogData {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  hint?: string;
}

export interface DropReasonDialogResult {
  reason: string;
}

export const DROP_REASON_MAX = 300;

@Component({
  selector: 'pdz-drop-reason-dialog',
  imports: [ButtonComponent, FieldComponent, InputDirective],
  template: `
    <div class="drop-reason">
      <p class="drop-reason__message">{{ data.message }}</p>
      <label
        pdz-field
        label="Reason"
        [hint]="data.hint ?? 'Organizers see it.'"
        required
        [error]="showError() ? 'Give a reason.' : null"
      >
        <textarea
          pdz-input
          rows="3"
          required
          [attr.maxlength]="max"
          [value]="reason()"
          (input)="onType($event)"
        ></textarea>
      </label>
    </div>
    <div class="pdz-dialog-actions">
      <button
        pdz-button
        variant="outlined"
        color="neutral"
        (click)="ref.close()"
      >
        {{ data.cancelLabel }}
      </button>
      <button pdz-button color="danger" (click)="submit()">
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
  styles: [
    `
      @use 'pdz-theming' as pdz;

      .drop-reason {
        display: flex;
        flex-direction: column;
        gap: pdz.layout(stack);
      }

      .drop-reason__message {
        margin: 0;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DropReasonDialogComponent {
  protected readonly ref = inject(
    DialogRef,
  ) as DialogRef<DropReasonDialogResult>;
  protected readonly data = inject<DropReasonDialogData>(DIALOG_DATA);
  protected readonly max = DROP_REASON_MAX;
  protected readonly reason = signal('');
  private readonly attempted = signal(false);
  protected readonly showError = computed(
    () => this.attempted() && !this.reason().trim(),
  );

  protected onType(event: Event): void {
    this.reason.set((event.target as HTMLTextAreaElement).value);
  }

  protected submit(): void {
    const reason = this.reason().trim();
    if (!reason) {
      this.attempted.set(true);
      return;
    }
    this.ref.close({ reason });
  }
}
