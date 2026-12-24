import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { TrackStep } from '../tournament-landing.model';

@Component({
  selector: 'pdz-season-track',
  imports: [MeterComponent],
  template: `
    <ol class="track">
      @for (step of steps(); track step.id) {
        <li
          class="track__step"
          [attr.data-state]="step.state"
          [attr.aria-current]="step.state === 'current' ? 'step' : null"
        >
          <pdz-meter
            size="sm"
            [tone]="step.state === 'current' ? 'primary' : 'neutral'"
            [segments]="step.segments"
            [value]="step.value"
            [max]="step.max"
            [label]="step.label + ' progress'"
          />
          <span class="track__text">
            <span class="track__label">{{ step.label }}</span>
            <span class="track__detail">{{ step.detail }}</span>
          </span>
        </li>
      }
    </ol>
  `,
  styleUrl: './season-track.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeasonTrackComponent {
  readonly steps = input.required<readonly TrackStep[]>();
}
