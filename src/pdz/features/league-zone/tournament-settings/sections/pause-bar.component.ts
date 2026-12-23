import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { pausedSpans } from './settings-model';

@Component({
  selector: 'pdz-pause-bar',
  template: `
    <div class="day__track">
      @for (span of spans(); track $index) {
        <span
          class="day__paused"
          [style.left.%]="span.left"
          [style.width.%]="span.width"
        ></span>
      }
    </div>
    <div class="day__hours">
      <span>12 AM</span>
      <span>6 AM</span>
      <span>12 PM</span>
      <span>6 PM</span>
      <span>12 AM</span>
    </div>
  `,
  styleUrl: './pause-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class PauseBarComponent {
  readonly start = input.required<string>();
  readonly end = input.required<string>();

  protected readonly spans = computed(() =>
    pausedSpans(this.start(), this.end()),
  );
}
