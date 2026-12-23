import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LEAGUE_ORGANIZERS_PATH,
  LEAGUE_ZONE_PATH,
} from '@pdz/core/route-paths';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { SettingRowComponent } from './setting-row.component';

@Component({
  selector: 'pdz-manage-settings',
  imports: [
    ButtonComponent,
    CardComponent,
    RouterLink,
    SectionComponent,
    SettingRowComponent,
  ],
  template: `
    <pdz-section heading="Manage">
      <pdz-card padding="lg">
        <pdz-setting-row
          id="organizers"
          heading="Organizers"
          [alwaysOpen]="true"
          help="Organizers run every tournament in the league."
        >
          <a
            pdz-button
            size="sm"
            variant="outlined"
            color="neutral"
            [routerLink]="organizersLink()"
            >Manage Organizers</a
          >
        </pdz-setting-row>
        <pdz-setting-row
          id="completion"
          heading="Finish the Season"
          [alwaysOpen]="true"
          help="Locks the results and adds the top three to the Hall of Fame."
        >
          <a
            pdz-button
            size="sm"
            variant="outlined"
            color="neutral"
            routerLink="../final-results"
            >{{ store.readOnly() ? 'View' : 'Review' }} Final Results</a
          >
        </pdz-setting-row>
        @if (store.deletion(); as deletion) {
          <pdz-setting-row
            id="delete"
            heading="Delete Tournament"
            [alwaysOpen]="true"
            help="Deletes its sign-ups, pools and settings for good."
          >
            <button
              pdz-button
              type="button"
              size="sm"
              variant="outlined"
              color="danger"
              [disabledReason]="deletion.reason"
              [loading]="deleting()"
              (click)="remove.emit()"
            >
              Delete
            </button>
          </pdz-setting-row>
        }
      </pdz-card>
    </pdz-section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManageSettingsComponent {
  readonly deleting = input(false);
  readonly remove = output<void>();

  protected readonly store = inject(TournamentSettingsStore);
  private readonly league = inject(LeagueZoneService);

  protected readonly organizersLink = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.league.leagueSlug(),
    LEAGUE_ORGANIZERS_PATH,
  ]);
}
