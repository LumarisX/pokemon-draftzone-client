import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoTourService } from '@pdz/core/demo/demo-tour.service';
import { DEMO_TOURS } from '@pdz/core/demo/demo-tours';
import { DISCORD_INVITE_URL } from '@pdz/core/external-links';
import { FIND_PATH, LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { injectCanCreateLeague } from '@pdz/features/league-zone/hosting-access';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { TourComponent } from '@pdz/shared/feedback/tour/tour.component';

@Component({
  selector: 'pdz-demo-tour',
  imports: [RouterLink, ButtonComponent, TourComponent],
  template: `
    @if (tour.running(); as place) {
      <pdz-tour
        [steps]="steps()"
        [index]="place.index"
        (stepChange)="tour.go({ tour: place.tour, index: $event })"
        (ended)="tour.end()"
      >
        <div pdz-tour-finish class="finish">
          @if (place.tour === 'new') {
            <a
              pdz-button
              size="sm"
              [routerLink]="findLink"
              (click)="tour.forget()"
              >Find a League</a
            >
          }
          @if (place.tour !== 'organizer') {
            <a
              pdz-button
              size="sm"
              [variant]="place.tour === 'new' ? 'tonal' : 'filled'"
              [routerLink]="trackLink"
              (click)="tour.forget()"
              >Track a League</a
            >
          } @else if (canCreateLeague()) {
            <a
              pdz-button
              size="sm"
              [routerLink]="hostLink"
              (click)="tour.forget()"
              >Host a League</a
            >
          } @else {
            <a
              pdz-button
              size="sm"
              target="_blank"
              rel="noopener noreferrer"
              [href]="discordUrl"
              >Request Access to Host</a
            >
          }
          <a
            pdz-button
            size="sm"
            variant="outlined"
            color="neutral"
            routerLink="/"
            (click)="tour.forget()"
            >Back to Home</a
          >
        </div>
      </pdz-tour>
    }
  `,
  styleUrl: './demo-tour.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoTourComponent {
  protected readonly tour = inject(DemoTourService);
  protected readonly findLink = ['/', LEAGUE_ZONE_PATH, FIND_PATH];
  protected readonly hostLink = ['/', LEAGUE_ZONE_PATH, 'new'];
  protected readonly discordUrl = DISCORD_INVITE_URL;
  protected readonly canCreateLeague = injectCanCreateLeague();
  protected readonly trackLink = draftLinks('').create;

  protected readonly steps = computed(() => {
    const place = this.tour.running();
    return place ? DEMO_TOURS[place.tour] : [];
  });
}
