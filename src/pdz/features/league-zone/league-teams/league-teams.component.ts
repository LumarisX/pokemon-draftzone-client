import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import {
  PageSection,
  PageSectionsComponent,
} from '@pdz/shared/layout/page-sections/page-sections.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { catchError, of } from 'rxjs';
import { waitingMessage } from '../tournament-milestones';
import { LeagueTeamCardComponent } from './league-team-card/league-team-card.component';

type PoolGroup = {
  poolSlug: string | null;
  name: string;
  teams: League.LeagueTeam[];
};

@Component({
  selector: 'pdz-league-teams',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    RouterLink,
    LeagueTeamCardComponent,
    SkeletonLayoutComponent,
    PageComponent,
    PageHeaderComponent,
    PageSectionsComponent,
    SectionComponent,
  ],
  templateUrl: './league-teams.component.html',
  styleUrl: './league-teams.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueTeamsComponent {
  private readonly leagueService = inject(LeagueZoneService);

  private readonly destroyRef = inject(DestroyRef);

  readonly pools = signal<PoolGroup[] | null | undefined>(undefined);

  private readonly info = toSignal(
    this.leagueService.getLeagueInfo().pipe(catchError(() => of(null))),
  );

  readonly noTeamsMessage = computed(() =>
    waitingMessage('Teams appear here once coaches are approved.', this.info()),
  );

  readonly emptyPoolMessage = computed(() =>
    waitingMessage(
      'Organizers place teams in pools after sign-ups.',
      this.info(),
    ),
  );

  readonly onlyPool = computed(() => {
    const groups = this.pools();
    return groups?.length === 1 ? groups[0] : null;
  });

  readonly sections = computed<PageSection[]>(() =>
    (this.pools() ?? []).map((group) => ({
      id: this.sectionId(group),
      label: group.name,
      count: group.teams.length,
    })),
  );

  constructor() {
    this.load();
  }

  load(): void {
    this.pools.set(undefined);
    this.leagueService
      .getTeamsByPool()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ pools }) => this.pools.set(pools),
        error: () => this.pools.set(null),
      });
  }

  groupKey(group: PoolGroup): string {
    return group.poolSlug ?? '';
  }

  sectionId(group: PoolGroup): string {
    return `pool-${group.poolSlug ?? 'unassigned'}`;
  }
}
