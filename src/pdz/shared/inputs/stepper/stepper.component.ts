import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';

@Component({
  selector: 'pdz-stepper',
  imports: [ButtonComponent],
  template: `
    <button
      pdz-button
      iconOnly
      type="button"
      variant="ghost"
      color="neutral"
      icon="remove"
      [attr.aria-label]="'Fewer ' + label()"
      [disabled]="value() <= min()"
      (click)="step(-1)"
    ></button>
    <output class="pdz-stepper__value">{{ value() }}</output>
    <button
      pdz-button
      iconOnly
      type="button"
      variant="ghost"
      color="neutral"
      icon="add"
      [attr.aria-label]="'More ' + label()"
      [disabled]="value() >= max()"
      (click)="step(1)"
    ></button>
  `,
  styleUrl: './stepper.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[attr.aria-label]': 'label()',
    '[class.pdz-stepper--zero]': 'empty()',
  },
})
export class StepperComponent {
  readonly value = model.required<number>();
  readonly label = input.required<string>();
  readonly min = input(0);
  readonly max = input(Number.MAX_SAFE_INTEGER);

  protected readonly empty = computed(() => this.value() === 0);

  protected step(by: 1 | -1): void {
    const next = this.value() + by;
    if (next >= this.min() && next <= this.max()) this.value.set(next);
  }
}
