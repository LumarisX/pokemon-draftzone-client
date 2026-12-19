import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { FIND_PATH, TIER_LIST_PATH } from '@pdz/core/route-paths';
import { HubSectionComponent } from '@pdz/features/leagues-home/section/hub-section.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TierListCardComponent } from '../tier-list-card/tier-list-card.component';
import { TierListScope, TierListService, TierListSummary } from '../tier-list.service';

const LIMIT = 50;

const GROUPS: { scope: TierListScope; heading: string }[] = [
  { scope: 'mine', heading: 'Owned' },
  { scope: 'leagues', heading: 'Shared With You' },
  { scope: 'saved', heading: 'Saved' },
];

type Group = (typeof GROUPS)[number] & { lists: TierListSummary[] };

@Component({
  selector: 'pdz-tier-lists-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    EmptyStateComponent,
    HubSectionComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
    TierListCardComponent,
  ],
  templateUrl: './tier-lists-home.component.html',
  styleUrl: './tier-lists-home.component.scss',
})
export class TierListsHomeComponent {
  private readonly tierLists = inject(TierListService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly findLink = ['/', TIER_LIST_PATH, FIND_PATH];
  protected readonly newLink = ['/', TIER_LIST_PATH, 'new'];

  protected readonly groups = signal<Group[] | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.groups.set(null);
    forkJoin(
      GROUPS.map((group) =>
        this.tierLists
          .browse({ scope: group.scope, limit: LIMIT })
          .pipe(map(({ tierLists }): Group => ({ ...group, lists: tierLists }))),
      ),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (groups) => this.show(groups),
        error: () => this.failed.set(true),
      });
  }

  protected drop(scope: TierListScope, id: string): void {
    this.show(
      (this.groups() ?? []).map((group) =>
        group.scope === scope
          ? { ...group, lists: group.lists.filter((list) => list.id !== id) }
          : group,
      ),
    );
  }

  private show(groups: Group[]): void {
    this.groups.set(groups.filter((group) => group.lists.length));
  }
}
