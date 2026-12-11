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
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { catchError, of } from 'rxjs';
import { waitingMessage } from '../tournament-milestones';
import { LeagueTeamsTableComponent } from './teams-table/teams-table.component';

type PoolGroup = {
  poolSlug: string | null;
  name: string;
  teams: League.LeagueTeam[];
};

@Component({
  selector: 'pdz-league-teams',
  imports: [
    ButtonComponent,
    DisclosureComponent,
    EmptyStateComponent,
    RouterLink,
    LeagueTeamsTableComponent,
    SkeletonLayoutComponent,
    PageComponent,
    PageHeaderComponent,
  ],
  templateUrl: './league-teams.component.html',
  styleUrl: './league-teams.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueTeamsComponent {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pools = signal<PoolGroup[] | null | undefined>(undefined);
  readonly collapsed = signal<ReadonlySet<string>>(new Set());

  private readonly info = toSignal(
    this.leagueService.getLeagueInfo().pipe(catchError(() => of(null))),
  );

  readonly noTeamsMessage = computed(() =>
    waitingMessage('Teams appear here once coaches are approved.', this.info()),
  );

  readonly slots = computed(() => this.info()?.draftCount?.min ?? 6);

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

  setOpen(group: PoolGroup, open: boolean): void {
    const key = this.poolKey(group);
    this.collapsed.update((current) => {
      const next = new Set(current);
      if (open) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  poolKey(group: PoolGroup): string {
    return `pool-${group.poolSlug ?? 'unassigned'}`;
  }
}
