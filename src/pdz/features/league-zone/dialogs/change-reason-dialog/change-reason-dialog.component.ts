import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  DIALOG_DATA,
  DialogRef,
  DialogService,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import {
  LOG_REASON_HINT,
  LOG_REASON_LABEL,
  LOG_REASON_MAX,
} from '@pdz/features/league-zone/tournament-log/tournament-log.service';

export interface ChangeReasonData {
  heading: string;
  message?: string;
  confirmLabel: string;
  danger?: boolean;
}

export interface ChangeReasonResult {
  reason?: string;
}

@Component({
  selector: 'pdz-change-reason-dialog',
  imports: [ButtonComponent, FieldComponent, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="change-reason">
      @if (data.message) {
        <p class="change-reason__message">{{ data.message }}</p>
      }
      <label pdz-field [label]="label" [hint]="hint">
        <textarea
          pdz-input
          rows="2"
          [attr.maxlength]="max"
          [value]="reason()"
          (input)="reason.set($any($event.target).value)"
        ></textarea>
      </label>
    </div>
    <div class="pdz-dialog-actions">
      <button
        pdz-button
        type="button"
        variant="ghost"
        color="neutral"
        (click)="ref.close()"
      >
        Cancel
      </button>
      <button
        pdz-button
        type="button"
        [color]="data.danger ? 'danger' : 'primary'"
        (click)="submit()"
      >
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
  styles: [
    `
      @use 'pdz-theming' as pdz;

      .change-reason {
        display: flex;
        flex-direction: column;
        gap: pdz.layout(stack);
      }

      .change-reason__message {
        margin: 0;
      }
    `,
  ],
})
export class ChangeReasonDialogComponent {
  protected readonly data = inject<ChangeReasonData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef) as DialogRef<ChangeReasonResult>;
  protected readonly label = LOG_REASON_LABEL;
  protected readonly hint = LOG_REASON_HINT;
  protected readonly max = LOG_REASON_MAX;
  protected readonly reason = signal('');

  protected submit(): void {
    this.ref.close({ reason: this.reason().trim() || undefined });
  }
}

export function askChangeReason(
  dialogs: DialogService,
  data: ChangeReasonData,
): Promise<ChangeReasonResult | undefined> {
  return dialogs.open<
    ChangeReasonDialogComponent,
    ChangeReasonResult,
    ChangeReasonData
  >(ChangeReasonDialogComponent, { heading: data.heading, size: 'sm', data })
    .closed;
}
