import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DiffComponent } from '@pdz/shared/data/diff/diff.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { StandingsGroup } from '../tournament-landing.model';

@Component({
  selector: 'pdz-standings-preview',
  imports: [DiffComponent, RecordComponent, TeamComponent],
  template: `
    @for (group of groups(); track group.id) {
      @if (groups().length > 1) {
        <h3 class="group">{{ group.label }}</h3>
      }
      <ol class="rows">
        @for (row of group.rows; track row.key) {
          <li class="row" [class.row--yours]="row.yours">
            <span class="row__rank">{{ row.rank }}</span>
            <pdz-team
              [name]="row.name"
              [logo]="row.logo"
              [coach]="row.coach"
              [link]="row.link"
            >
              @if (row.label) {
                <span pdz-team-meta class="row__label">{{ row.label }}</span>
              }
            </pdz-team>
            @if (row.wins !== null && row.losses !== null) {
              <pdz-record
                size="sm"
                [wins]="row.wins"
                [draws]="row.draws"
                [losses]="row.losses"
              />
            }
            @if (row.diff !== null) {
              <pdz-diff size="sm" [value]="row.diff" />
            }
          </li>
          @if (row.cut) {
            <li class="cut">{{ row.cut }}</li>
          }
        }
      </ol>
    }
  `,
  styleUrl: './standings-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandingsPreviewComponent {
  readonly groups = input.required<readonly StandingsGroup[]>();
}
