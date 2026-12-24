import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { CountdownComponent } from '@pdz/shared/time/countdown/countdown.component';
import { matchClock, matchDay } from '@pdz/shared/time/timezone';

@Component({
  selector: 'pdz-match-time',
  imports: [CountdownComponent],
  template: `
    <span class="match-time__date">{{ day() }}</span>
    <span class="match-time__clock">{{ clock() }}</span>
    <pdz-countdown
      class="match-time__countdown"
      [target]="date()"
      [showTitle]="false"
    />
  `,
  styleUrl: './match-time.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchTimeComponent {
  readonly date = input.required<string | null>();

  protected readonly day = computed(() => matchDay(this.date()));
  protected readonly clock = computed(() => matchClock(this.date()));
}
