import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AboutOrganizerComponent } from './about-organizer.component';
import { AboutRulesComponent } from './about-rules.component';

@Component({
  selector: 'pdz-about-season',
  imports: [AboutOrganizerComponent, AboutRulesComponent],
  templateUrl: './about-season.component.html',
  styleUrl: './about-season.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutSeasonComponent {
  protected readonly stages = [
    {
      title: 'Sign-Ups',
      usually: 'Copy answers out of a form',
      here: 'Approve a coach and the bot gives them their Discord role',
    },
    {
      title: 'Draft',
      usually: 'Ping whoever is up next',
      here: 'The bot pings them, the clock runs and coaches can queue picks ahead',
    },
    {
      title: 'Weekly Matches',
      usually: 'Chase scores and count KOs by hand',
      here: 'Coaches send the replay, the KOs are counted and you approve it',
    },
    {
      title: 'Standings and Playoffs',
      usually: 'Fix spreadsheet formulas',
      here: 'Standings and tiebreakers update with every result',
    },
  ];
}
