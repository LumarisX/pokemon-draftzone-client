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
  DialogService,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { fromLocalInput, toLocalInput } from '@pdz/shared/time/local-input';
import { plural } from '../schedule-format';

export interface RoundSettings {
  name: string;
  matchDeadline: string | null;
  tradeDeadline: string | null;
}

export interface RoundSettingsData extends RoundSettings {
  laterRounds: number;
}

export interface RoundSettingsResult extends RoundSettings {
  moveLater: boolean;
}

@Component({
  selector: 'pdz-round-settings-dialog',
  imports: [
    ButtonComponent,
    CheckComponent,
    ChoiceDirective,
    FieldComponent,
    InputDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="round-settings">
      <label pdz-field label="Round Name">
        <input
          pdz-input
          type="text"
          [value]="name()"
          (input)="name.set($any($event.target).value)"
        />
      </label>
      <label pdz-field label="Match Deadline">
        <input
          pdz-input
          type="datetime-local"
          [value]="matchDeadline()"
          (input)="matchDeadline.set($any($event.target).value)"
        />
      </label>
      @if (canMoveLater()) {
        <label
          pdz-check
          label="Move later deadlines too"
          [description]="laterText"
        >
          <input
            pdz-checkbox
            type="checkbox"
            [checked]="moveLater()"
            (change)="moveLater.set($any($event.target).checked)"
          />
        </label>
      }
      <label pdz-field label="Trade Deadline">
        <input
          pdz-input
          type="datetime-local"
          [value]="tradeDeadline()"
          (input)="tradeDeadline.set($any($event.target).value)"
        />
      </label>
    </div>

    <div class="pdz-dialog-actions">
      <button pdz-button variant="ghost" color="neutral" (click)="ref.close()">
        Cancel
      </button>
      <button pdz-button (click)="save()">Save Round</button>
    </div>
  `,
  styles: `
    .round-settings {
      display: flex;
      flex-direction: column;
      gap: var(--pdz-space-md);
    }
  `,
})
export class RoundSettingsDialogComponent {
  private readonly data = inject(DIALOG_DATA) as RoundSettingsData;
  protected readonly ref = inject(DialogRef) as DialogRef<RoundSettingsResult>;

  protected readonly name = signal(this.data.name);
  protected readonly matchDeadline = signal(toLocalInput(this.data.matchDeadline));
  protected readonly tradeDeadline = signal(toLocalInput(this.data.tradeDeadline));

  protected readonly moveLater = signal(false);

  protected readonly laterText = `${plural(this.data.laterRounds, 'later round')} ${
    this.data.laterRounds === 1 ? 'moves' : 'move'
  } by the same amount.`;

  protected readonly canMoveLater = computed(
    () =>
      this.data.laterRounds > 0 &&
      !!this.data.matchDeadline &&
      !!this.matchDeadline() &&
      this.matchDeadline() !== toLocalInput(this.data.matchDeadline),
  );

  protected save(): void {
    this.ref.close({
      name: this.name().trim() || this.data.name,
      matchDeadline: fromLocalInput(this.matchDeadline()),
      tradeDeadline: fromLocalInput(this.tradeDeadline()),
      moveLater: this.canMoveLater() && this.moveLater(),
    });
  }
}

export function editRoundSettings(
  dialogs: DialogService,
  data: RoundSettingsData,
): Promise<RoundSettingsResult | undefined> {
  return dialogs.open<
    RoundSettingsDialogComponent,
    RoundSettingsResult,
    RoundSettingsData
  >(RoundSettingsDialogComponent, {
    heading: `${data.name} Settings`,
    size: 'sm',
    data,
  }).closed;
}
