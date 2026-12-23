import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { HomeRow } from '@pdz/features/leagues-home/leagues-home.model';
import { TournamentRowComponent } from '@pdz/features/leagues-home/tournament-row/tournament-row.component';
import { AboutSampleDirective } from './about-sample.directive';

@Component({
  selector: 'pdz-about-sample-row',
  imports: [AboutSampleDirective, TournamentRowComponent],
  template: `<pdz-tournament-row
    pdzAboutSample
    [row]="row()"
    [headingLevel]="3"
    (explore)="explore.emit()"
  />`,
  styleUrl: './about-sample-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutSampleRowComponent {
  readonly row = input.required<HomeRow>();
  readonly explore = output<void>();
}
