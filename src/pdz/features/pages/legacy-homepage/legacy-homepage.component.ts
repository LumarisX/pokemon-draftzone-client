import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  DISCORD_INVITE_URL,
  GITHUB_URL,
  SHOP_URL,
} from '@pdz/core/external-links';
import { ABOUT_PATH, SUPPORT_PATH } from '@pdz/core/route-paths';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { ChangelogCoreComponent } from '@pdz/features/pages/homepage/changelog-core/changelog-core.component';
import { NewsCoreComponent } from '@pdz/features/pages/homepage/news-core/news-core.component';

interface HomeLink {
  label: string;
  icon: string;
  href: string;
  fill?: boolean;
}

@Component({
  selector: 'pdz-legacy-homepage',
  imports: [
    ButtonComponent,
    CardComponent,
    ChangelogCoreComponent,
    IconComponent,
    NewsCoreComponent,
    RouterLink,
  ],
  templateUrl: './legacy-homepage.component.html',
  styleUrl: './legacy-homepage.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegacyHomepageComponent {
  readonly aboutPath = ABOUT_PATH;
  readonly supportPath = SUPPORT_PATH;

  readonly links: HomeLink[] = [
    {
      label: 'Join Our Discord',
      icon: 'discord',
      href: DISCORD_INVITE_URL,
    },
    {
      label: 'Shop Merch',
      icon: 'apparel',
      href: SHOP_URL,
      fill: true,
    },
    {
      label: 'GitHub',
      icon: 'github',
      href: GITHUB_URL,
    },
  ];
}
