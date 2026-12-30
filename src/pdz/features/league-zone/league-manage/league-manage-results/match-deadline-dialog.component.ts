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
import { fromLocalInput, toLocalInput } from '@pdz/shared/time/local-input';

export interface MatchDeadlineData {
  teams: string;
  deadline: string | null;
  ownDeadline: boolean;
}

export interface MatchDeadlineResult {
  deadline: string | null;
  reason?: string;
}

@Component({
  selector: 'pdz-match-deadline-dialog',
  imports: [ButtonComponent, FieldComponent, InputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="match-deadline">
      <label
        pdz-field
        label="Deadline"
        hint="Only this match changes. The round keeps its deadline."
        [error]="error()"
      >
        <input
          pdz-input
          type="datetime-local"
          [value]="deadline()"
          (input)="setDeadline($any($event.target).value)"
        />
      </label>
      <label pdz-field label="Reason (Optional)" hint="Coaches can read this in the Log.">
        <input
          pdz-input
          type="text"
          maxlength="500"
          [value]="reason()"
          (input)="reason.set($any($event.target).value)"
        />
      </label>
    </div>

    <div class="pdz-dialog-actions">
      <button pdz-button variant="ghost" color="neutral" (click)="ref.close()">
        Cancel
      </button>
      @if (data.ownDeadline) {
        <button
          pdz-button
          variant="outlined"
          color="neutral"
          (click)="finish(null)"
        >
          Use Round Deadline
        </button>
      }
      <button pdz-button (click)="save()">Save Deadline</button>
    </div>
  `,
  styles: `
    .match-deadline {
      display: flex;
      flex-direction: column;
      gap: var(--pdz-space-md);
    }
  `,
})
export class MatchDeadlineDialogComponent {
  protected readonly data = inject(DIALOG_DATA) as MatchDeadlineData;
  protected readonly ref = inject(DialogRef) as DialogRef<MatchDeadlineResult>;

  protected readonly deadline = signal(toLocalInput(this.data.deadline));
  protected readonly reason = signal('');
  protected readonly error = signal('');

  protected setDeadline(value: string): void {
    this.deadline.set(value);
    this.error.set('');
  }

  protected save(): void {
    const deadline = fromLocalInput(this.deadline());
    if (!deadline) {
      this.error.set('Pick a date and time.');
      return;
    }
    this.finish(deadline);
  }

  protected finish(deadline: string | null): void {
    this.ref.close({ deadline, reason: this.reason().trim() || undefined });
  }
}

export function chooseMatchDeadline(
  dialogs: DialogService,
  data: MatchDeadlineData,
): Promise<MatchDeadlineResult | undefined> {
  return dialogs.open<
    MatchDeadlineDialogComponent,
    MatchDeadlineResult,
    MatchDeadlineData
  >(MatchDeadlineDialogComponent, {
    heading: 'Change Deadline',
    subheading: data.teams,
    size: 'sm',
    data,
  }).closed;
}
