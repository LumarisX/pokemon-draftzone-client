import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  LeagueManageService,
  PoolDetails,
} from '@pdz/features/league-zone/league-manage/league-manage.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { DurationInputComponent } from '@pdz/shared/inputs/duration/duration-input.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { Observable } from 'rxjs';

export type ClockAdjustDialogData =
  | { kind: 'bank'; teamId: string; seconds: number }
  | { kind: 'time-left'; seconds: number };

const MAX_NOTE = 500;

@Component({
  selector: 'pdz-clock-adjust-dialog',
  imports: [
    FormsModule,
    ButtonComponent,
    DurationInputComponent,
    FieldComponent,
    InputDirective,
  ],
  template: `
    <div class="clock-adjust">
      <pdz-duration-input
        [label]="data.kind === 'bank' ? 'Bank' : 'Time Left'"
        [min]="data.kind === 'bank' ? 0 : 60"
        [error]="error()"
        [value]="seconds()"
        (valueChange)="seconds.set($event)"
      />
      <label pdz-field label="Note" hint="Shows in the tournament log.">
        <textarea
          pdz-input
          rows="2"
          name="note"
          [attr.maxlength]="maxNote"
          [ngModel]="note()"
          (ngModelChange)="note.set($event)"
        ></textarea>
      </label>
    </div>
    <div class="pdz-dialog-actions">
      <button
        pdz-button
        type="button"
        variant="outlined"
        color="neutral"
        (click)="ref.close()"
      >
        Cancel
      </button>
      <button pdz-button type="button" [loading]="saving()" (click)="save()">
        Save
      </button>
    </div>
  `,
  styleUrl: './clock-adjust-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClockAdjustDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<PoolDetails>;
  protected readonly data = inject<ClockAdjustDialogData>(DIALOG_DATA);
  private readonly service = inject(LeagueManageService);

  protected readonly maxNote = MAX_NOTE;
  protected readonly seconds = signal(this.data.seconds);
  protected readonly note = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected save(): void {
    if (this.saving()) return;
    if (this.data.kind === 'time-left' && this.seconds() < 60) {
      this.error.set('Give the turn at least a minute.');
      return;
    }
    this.error.set(null);
    this.saving.set(true);
    const reason = this.note().trim() || undefined;
    const request: Observable<PoolDetails> =
      this.data.kind === 'bank'
        ? this.service.setBank(this.data.teamId, this.seconds(), reason)
        : this.service.setTimeLeft(this.seconds(), reason);
    request.subscribe({
      next: (details) => this.ref.close(details),
      error: (error) => {
        this.saving.set(false);
        this.error.set(
          apiErrorMessage(
            error,
            this.data.kind === 'bank'
              ? 'Could not set the bank.'
              : 'Could not set the time left.',
          ),
        );
      },
    });
  }
}
