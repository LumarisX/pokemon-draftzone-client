import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  ADMIN_PATH,
  DASHBOARD_PATH,
  FIND_PATH,
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  PROFILE_PATH,
  TIER_LIST_PATH,
  TOOLS_PATH,
} from '@pdz/core/route-paths';
import { DEMO_PATH } from '@pdz/core/demo/demo-league';
import { SHOP_URL } from '@pdz/core/external-links';
import { AuthService } from '@pdz/core/services/auth0.service';
import { NavContextService } from '@pdz/core/services/nav-context.service';
import { RoleService } from '@pdz/core/services/role.service';
import { UnreadService } from '@pdz/features/pages/homepage/unread.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { BadgeComponent } from '@pdz/shared/data/badge/badge.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TabNavLinkComponent } from '@pdz/shared/layout/tab-nav/tab-nav-link.component';
import { TabNavComponent } from '@pdz/shared/layout/tab-nav/tab-nav.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { filter, map } from 'rxjs';
import { LoginButtonComponent } from './login-button/login-button.component';

interface NavTab {
  title: string;
  route: string;
  also?: string[];
}

interface NavTool {
  title: string;
  route: string;
  icon: string;
}

const tool = (path: string) => `/${TOOLS_PATH}/${path}`;

@Component({
  selector: 'pdz-top-navbar',
  imports: [
    AsyncPipe,
    RouterLink,
    RouterLinkActive,
    IconComponent,
    LoginButtonComponent,
    ButtonComponent,
    BadgeComponent,
    TabNavComponent,
    TabNavLinkComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
  ],
  templateUrl: './top-navbar.component.html',
  styleUrl: './top-navbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopNavbarComponent {
  private unreadService = inject(UnreadService);
  private router = inject(Router);

  readonly shopUrl = SHOP_URL;
  readonly adminPath = `/${ADMIN_PATH}/users`;
  readonly isAdmin$ = inject(RoleService).isAdmin$;
  readonly navDrawer = inject(NavContextService).drawer;
  readonly newsBadge = this.unreadService.newsCount;

  private readonly signedIn = toSignal(inject(AuthService).isAuthenticated$, {
    initialValue: false,
  });

  readonly tabs = computed<NavTab[]>(() => [
    {
      title: 'Leagues',
      route: this.signedIn()
        ? `/${LEAGUE_ZONE_PATH}`
        : `/${LEAGUE_ZONE_PATH}/${FIND_PATH}`,
      also: [
        `/${LEAGUE_ZONE_PATH}`,
        `/${DASHBOARD_PATH}`,
        `/${PROFILE_PATH}`,
        `/${DEMO_PATH}`,
      ],
    },
    {
      title: 'Tier Lists',
      route: this.signedIn()
        ? `/${TIER_LIST_PATH}`
        : `/${TIER_LIST_PATH}/${FIND_PATH}`,
      also: [`/${TIER_LIST_PATH}`],
    },
    { title: 'Planner', route: `/${PLANNER_PATH}` },
  ]);

  readonly tools: NavTool[] = [
    {
      title: 'Replay Analyzer',
      route: tool('replay-analyzer'),
      icon: 'analytics',
    },
    { title: 'One-Time Matchup', route: tool('quick-matchup'), icon: 'bolt' },
    { title: 'Quick Draft', route: tool('quick-draft'), icon: 'playing_cards' },
    {
      title: 'Time Converter',
      route: tool('time-converter'),
      icon: 'calendar_clock',
    },
    { title: 'Pokémon Search', route: tool('pokemon-search'), icon: 'search' },
    { title: 'Wheel Randomizer', route: tool('wheel'), icon: 'casino' },
  ];

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly alsoActive = computed(() => {
    const url = this.url().split(/[?#]/)[0];
    return new Set(
      this.tabs()
        .filter(
          (tab) =>
            !!tab.also?.some(
              (prefix) => url === prefix || url.startsWith(`${prefix}/`),
            ),
        )
        .map((tab) => tab.route),
    );
  });

  readonly toolsActive = computed(() => {
    const url = this.url().split(/[?#]/)[0];
    return this.tools.some(
      (item) => url === item.route || url.startsWith(`${item.route}/`),
    );
  });
}
