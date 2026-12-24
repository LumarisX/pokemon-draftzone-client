import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  BUY_ME_A_COFFEE_URL,
  DISCORD_INVITE_URL,
  SHOP_URL,
  SUPPORT_URL,
  VENMO_URL,
} from '@pdz/core/external-links';
import { TelemetryAction } from '@pdz/core/telemetry/telemetry.model';
import { TelemetryService } from '@pdz/core/telemetry/telemetry.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';

interface TipLink {
  name: string;
  href: string;
  iconSrc: string;
  action: TelemetryAction;
}

@Component({
  selector: 'pdz-support',
  imports: [ButtonComponent, CardComponent, PageComponent, PageHeaderComponent],
  templateUrl: './support.component.html',
  styleUrl: './support.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupportComponent {
  private readonly telemetry = inject(TelemetryService);

  protected readonly fourthwallUrl = SUPPORT_URL;
  protected readonly shopUrl = SHOP_URL;
  protected readonly discordUrl = DISCORD_INVITE_URL;

  protected readonly memberPerks: readonly string[] = [
    'A guaranteed spot in PDBL seasons',
    'Extra voting power and better giveaway odds',
    'A supporter role in our Discord',
    'Exclusive merch, with shop discounts on the higher tiers',
  ];

  protected readonly tipLinks: readonly TipLink[] = [
    {
      name: 'Buy Me a Coffee',
      href: BUY_ME_A_COFFEE_URL,
      iconSrc: '/assets/icons/media/bmc-logo.svg',
      action: 'support-coffee',
    },
    {
      name: 'Venmo',
      href: VENMO_URL,
      iconSrc: '/assets/icons/media/venmo-icon.svg',
      action: 'support-venmo',
    },
  ];

  protected count(action: TelemetryAction): void {
    this.telemetry.action(action);
  }
}
