import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SAMPLE_TRACKED } from './about-lab.fixtures';
import { AboutPerk, AboutPerksComponent } from './about-perks.component';
import { AboutSampleRowComponent } from './about-sample-row.component';

@Component({
  selector: 'pdz-about-track',
  imports: [AboutPerksComponent, AboutSampleRowComponent, IconComponent],
  templateUrl: './about-track.component.html',
  styleUrl: './about-track.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutTrackComponent {
  readonly explore = output<void>();

  protected readonly row = SAMPLE_TRACKED;

  protected readonly sources = [
    { icon: 'table', label: 'Spreadsheets' },
    { icon: 'discord', label: 'Discord Servers' },
    { icon: 'public', label: 'Other Draft Sites' },
  ];

  protected readonly perks: readonly AboutPerk[] = [
    {
      title: 'Full Prep for Every Opponent',
      text: 'You get the same matchup breakdown as leagues hosted here.',
    },
    {
      title: 'Scores Straight From Replays',
      text: 'Paste the link, and your KOs and record are filled in.',
    },
    {
      title: 'Nobody Else Has to Join',
      text: 'Only you need an account. Your league keeps running how it does now.',
    },
  ];
}
