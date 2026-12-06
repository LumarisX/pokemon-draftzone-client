import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  FIND_PATH,
  LEAGUE_ZONE_PATH,
  PROFILE_PATH,
  TIER_LIST_PATH,
} from '@pdz/core/route-paths';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { injectCanCreateLeague } from '@pdz/features/league-zone/hosting-access';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { Dashboard } from './dashboard.model';
import { DashboardService } from './dashboard.service';
import { DashboardTournamentRowComponent } from './tournament-row/dashboard-tournament-row.component';

@Component({
  selector: 'pdz-dashboard',
  imports: [
    RouterLink,
    ButtonComponent,
    DashboardTournamentRowComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  private readonly dashboardService = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canCreateLeague = injectCanCreateLeague();
  protected readonly findLink = ['/', LEAGUE_ZONE_PATH, FIND_PATH];
  protected readonly leaguesLink = ['/', LEAGUE_ZONE_PATH];
  protected readonly startLink = ['/', LEAGUE_ZONE_PATH, 'new'];
  protected readonly trackLink = draftLinks('').create;
  protected readonly tierListsLink = ['/', TIER_LIST_PATH];
  protected readonly profileLink = ['/', PROFILE_PATH];

  protected readonly dashboard = signal<Dashboard | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.dashboard.set(null);
    this.dashboardService
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dashboard) => this.dashboard.set(dashboard),
        error: () => this.failed.set(true),
      });
  }
}
