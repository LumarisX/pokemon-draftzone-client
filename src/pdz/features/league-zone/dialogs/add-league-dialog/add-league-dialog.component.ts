import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FIND_PATH, LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { injectCanCreateLeague } from '@pdz/features/league-zone/hosting-access';
import {
  DIALOG_DATA,
  DialogRef,
  DialogService,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';

export type AddLeagueChoice = 'host' | 'join' | 'track';

export interface AddLeagueDialogData {
  canHost: boolean;
}

const DESTINATIONS: Record<AddLeagueChoice, unknown[]> = {
  host: ['/', LEAGUE_ZONE_PATH, 'new'],
  join: ['/', LEAGUE_ZONE_PATH, FIND_PATH],
  track: draftLinks('').create,
};

@Component({
  selector: 'pdz-add-league-dialog',
  imports: [FormsModule, ChoiceCardComponent, ChoiceCardsComponent],
  template: `
    <pdz-choice-cards
      size="lg"
      aria-label="How to add a league"
      [ngModel]="null"
      (ngModelChange)="ref.close($event)"
    >
      <pdz-choice-card
        value="host"
        icon="home"
        label="Host a League"
        [description]="
          data.canHost
            ? 'Run your own league on DraftZone.'
            : 'Hosting is invite-only during the beta.'
        "
        [points]="hostPoints"
        [disabled]="!data.canHost"
      />
      <pdz-choice-card
        value="join"
        icon="group_add"
        label="Join a League"
        description="Sign up for a league hosted on DraftZone."
        [points]="joinPoints"
      />
      <pdz-choice-card
        value="track"
        icon="public"
        label="Track a League"
        description="Follow your team in a league hosted anywhere else."
        [points]="trackPoints"
      />
    </pdz-choice-cards>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddLeagueDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<AddLeagueChoice>;
  protected readonly data = inject<AddLeagueDialogData>(DIALOG_DATA);

  protected readonly hostPoints = [
    'Sign-ups and team approvals',
    'Live draft board with pick timers',
    'Schedule, scores and standings',
    'Trades, power rankings and a Hall of Fame',
  ];

  protected readonly joinPoints = [
    'Browse leagues with open sign-ups',
    'Sign up from the league page',
    'Draft and play with it all in one place',
  ];

  protected readonly trackPoints = [
    'Your roster and schedule in one place',
    'Matchup prep for every opponent',
    'Scores and team statistics',
  ];
}

export function injectAddLeague(): () => void {
  const dialog = inject(DialogService);
  const router = inject(Router);
  const canHost = injectCanCreateLeague();

  return () => {
    dialog
      .open<AddLeagueDialogComponent, AddLeagueChoice, AddLeagueDialogData>(
        AddLeagueDialogComponent,
        {
          heading: 'Add a League',
          size: 'lg',
          data: { canHost: canHost() },
        },
      )
      .closed.then((choice) => {
        if (choice) void router.navigate(DESTINATIONS[choice]);
      });
  };
}
