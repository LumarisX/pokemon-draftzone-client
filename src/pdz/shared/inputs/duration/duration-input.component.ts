import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  model,
} from '@angular/core';
import { FieldComponent } from '../field/field.component';
import { InputDirective } from '../field/input.directive';

const HOUR = 3600;
const MINUTE = 60;

@Component({
  selector: 'pdz-duration-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FieldComponent, InputDirective],
  template: `
    <div pdz-field [label]="label()" [hint]="hint()" [error]="error()">
      <div class="duration">
        <span class="duration__part">
          <input
            pdz-input
            class="duration__number"
            type="number"
            inputmode="numeric"
            min="0"
            [attr.max]="maxHours()"
            [size]="size()"
            [disabled]="disabled()"
            [value]="hours()"
            [attr.aria-label]="label() ? label() + ' hours' : 'Hours'"
            (change)="setHours($event)"
          />
          <span class="duration__unit" aria-hidden="true">h</span>
        </span>
        <span class="duration__part">
          <input
            pdz-input
            class="duration__number"
            type="number"
            inputmode="numeric"
            min="0"
            max="59"
            [size]="size()"
            [disabled]="disabled()"
            [value]="minutes()"
            [attr.aria-label]="label() ? label() + ' minutes' : 'Minutes'"
            (change)="setMinutes($event)"
          />
          <span class="duration__unit" aria-hidden="true">min</span>
        </span>
      </div>
    </div>
  `,
  styleUrl: './duration-input.component.scss',
})
export class DurationInputComponent {
  readonly value = model(0);
  readonly label = input<string>();
  readonly hint = input<string>();
  readonly error = input<string | null>(null);
  readonly size = input<'xs' | 'sm' | 'md'>('md');
  readonly min = input(0);
  readonly max = input(30 * 24 * HOUR);
  readonly disabled = input(false, { transform: booleanAttribute });

  protected readonly hours = computed(() =>
    Math.floor(Math.max(0, this.value()) / HOUR),
  );
  protected readonly minutes = computed(() =>
    Math.floor((Math.max(0, this.value()) % HOUR) / MINUTE),
  );
  protected readonly maxHours = computed(() => Math.floor(this.max() / HOUR));

  protected setHours(event: Event): void {
    this.commit(this.read(event) * HOUR + this.minutes() * MINUTE);
  }

  protected setMinutes(event: Event): void {
    this.commit(this.hours() * HOUR + Math.min(59, this.read(event)) * MINUTE);
  }

  private read(event: Event): number {
    const raw = Number((event.target as HTMLInputElement).value);
    return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  }

  private commit(seconds: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), seconds));
    this.value.set(next);
  }
}
