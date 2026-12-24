import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SUPPORT_PATH } from '@pdz/core/route-paths';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { AboutPerk, AboutPerksComponent } from './about-perks.component';

@Component({
  selector: 'pdz-about-cost',
  imports: [AboutPerksComponent, ButtonComponent, CardComponent, RouterLink],
  templateUrl: './about-cost.component.html',
  styleUrl: './about-cost.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutCostComponent {
  protected readonly supportLink = ['/', SUPPORT_PATH];

  protected readonly promises: readonly AboutPerk[] = [
    {
      title: 'No Fees',
      text: "The site doesn't charge you to join, play in or host a league.",
    },
    {
      title: 'No Ads',
      text: "There are none anywhere on the site, and we don't sell your information.",
    },
    {
      title: 'No Paid Features',
      text: "Everyone gets every feature. Donating doesn't unlock any site features.",
    },
  ];
}
