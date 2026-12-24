import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatchupComponent } from '@pdz/shared/data/matchup/matchup.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { NumberSuffixPipe } from '@pdz/shared/pipes/number-suffix.pipe';
import { MatchTimeComponent } from '@pdz/shared/time/match-time/match-time.component';
import { FeaturedMatch } from '../tournament-landing.model';

@Component({
  selector: 'pdz-featured-match',
  imports: [
    RouterLink,
    MatchTimeComponent,
    MatchupComponent,
    NumberSuffixPipe,
    RecordComponent,
    SectionComponent,
  ],
  template: `
    @let shown = match();
    <pdz-section [heading]="shown.heading">
      <span pdz-section-trailing>{{ shown.round }}</span>
      <a class="match" [routerLink]="shown.link">
        <pdz-matchup size="strip" [team1]="shown.team1" [team2]="shown.team2">
          @if (shown.standing1; as standing) {
            <span pdz-matchup-team1 class="standing">
              {{ standing.rank | numbersuffix }}
              <pdz-record
                size="sm"
                [wins]="standing.wins"
                [draws]="standing.draws"
                [losses]="standing.losses"
              />
            </span>
          }
          @if (shown.standing2; as standing) {
            <span pdz-matchup-team2 class="standing">
              {{ standing.rank | numbersuffix }}
              <pdz-record
                size="sm"
                [wins]="standing.wins"
                [draws]="standing.draws"
                [losses]="standing.losses"
              />
            </span>
          }
          @if (shown.scheduledAt; as date) {
            <pdz-match-time pdz-matchup-center class="when" [date]="date" />
          }
          @if (shown.note; as note) {
            <span
              pdz-matchup-center
              class="note"
              [class.note--late]="shown.late"
              >{{ note }}</span
            >
          }
        </pdz-matchup>
      </a>
    </pdz-section>
  `,
  styleUrl: './featured-match.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturedMatchComponent {
  readonly match = input.required<FeaturedMatch>();
}
