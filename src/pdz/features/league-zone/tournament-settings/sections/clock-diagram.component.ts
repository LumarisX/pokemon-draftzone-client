import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { SettingsValue } from '@pdz/features/league-zone/tournament-settings/settings-schema';

const HEIGHT = 34;
const BAR = 12;
const STEP = 19;
const TIME_LEFT: Record<SettingsValue['clockMode'], readonly number[]> = {
  turn: [1, 1, 1, 1, 1, 1, 1],
  bank: [1, 0.7, 0.8, 0.45, 0.55, 0.25, 0.35],
  none: [0, 0, 0, 0, 0, 0, 0],
};

@Component({
  selector: 'pdz-clock-diagram',
  template: `
    <svg class="clock" aria-hidden="true" viewBox="0 0 134 35">
      @for (bar of bars(); track $index) {
        <rect
          class="clock__track"
          [class.clock__track--open]="mode() === 'none'"
          [attr.x]="bar.x"
          y="0.5"
          [attr.width]="width"
          [attr.height]="height"
          rx="2"
        />
        @if (bar.fill) {
          <rect
            class="clock__time"
            [attr.x]="bar.x"
            [attr.y]="0.5 + height - bar.fill"
            [attr.width]="width"
            [attr.height]="bar.fill"
            rx="2"
          />
        }
      }
    </svg>
  `,
  styleUrl: './clock-diagram.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClockDiagramComponent {
  readonly mode = input.required<SettingsValue['clockMode']>();

  protected readonly width = BAR;
  protected readonly height = HEIGHT;
  protected readonly bars = computed(() =>
    TIME_LEFT[this.mode()].map((left, index) => ({
      x: 4 + index * STEP,
      fill: left * HEIGHT,
    })),
  );
}
