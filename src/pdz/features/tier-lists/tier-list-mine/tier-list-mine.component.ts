import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { FIND_PATH, TIER_LIST_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import {
  StartTournamentData,
  StartTournamentDialogComponent,
} from '../start-tournament-dialog/start-tournament-dialog.component';
import { TierListCardComponent } from '../tier-list-card/tier-list-card.component';
import {
  MoveTierListData,
  MoveTierListDialogComponent,
} from '../tier-list-owner/move-tier-list-dialog.component';
import { TierListCopyService } from '../tier-list-owner/tier-list-copy.service';
import { OwnerLeague, TierListOwnersService } from '../tier-list-owner/tier-list-owners.service';
import { TierListService, TierListSummary } from '../tier-list.service';

const LIMIT = 50;

type LeagueGroup = { slug: string; name: string; lists: TierListSummary[] };

@Component({
  selector: 'pdz-tier-list-mine',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    ButtonComponent,
    EmptyStateComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
    TierListCardComponent,
  ],
  templateUrl: './tier-list-mine.component.html',
  styleUrl: './tier-list-mine.component.scss',
})
export class TierListMineComponent implements OnInit {
  private readonly tierListService = inject(TierListService);
  private readonly owners = inject(TierListOwnersService);
  private readonly copier = inject(TierListCopyService);
  private readonly toasts = inject(ToastService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly path = TIER_LIST_PATH;
  protected readonly findLink = ['/', TIER_LIST_PATH, FIND_PATH];
  protected readonly mine = signal<TierListSummary[] | null>(null);
  protected readonly leagueLists = signal<TierListSummary[]>([]);
  protected readonly leagues = signal<OwnerLeague[]>([]);
  protected readonly failed = signal(false);
  protected readonly busy = signal<string | null>(null);

  protected readonly groups = computed<LeagueGroup[]>(() => {
    const groups = new Map<string, LeagueGroup>();
    for (const league of this.leagues())
      groups.set(league.leagueSlug, { slug: league.leagueSlug, name: league.name, lists: [] });
    for (const list of this.leagueLists()) {
      if (list.owner.kind !== 'league' || !list.owner.slug) continue;
      const group = groups.get(list.owner.slug) ?? {
        slug: list.owner.slug,
        name: list.owner.name ?? 'League',
        lists: [],
      };
      group.lists.push(list);
      groups.set(list.owner.slug, group);
    }
    return [...groups.values()].filter((group) => group.lists.length);
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.mine.set(null);
    this.leagueLists.set([]);
    forkJoin({
      mine: this.tierListService.browse({ scope: 'mine', limit: LIMIT }),
      leagueLists: this.tierListService.browse({ scope: 'leagues', limit: LIMIT }),
      leagues: this.owners.leagues(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ mine, leagueLists, leagues }) => {
          this.leagues.set(leagues);
          this.leagueLists.set(leagueLists.tierLists);
          this.mine.set(mine.tierLists);
        },
        error: () => this.failed.set(true),
      });
  }

  protected async copy(list: TierListSummary): Promise<void> {
    this.busy.set(list.slug);
    const copied = await this.copier.copy(list);
    this.busy.set(null);
    if (copied) this.router.navigate(['/', TIER_LIST_PATH, copied.slug, 'edit']);
  }

  protected async moveToLeague(list: TierListSummary): Promise<void> {
    const moved = await this.dialogs.open<MoveTierListDialogComponent, string, MoveTierListData>(
      MoveTierListDialogComponent,
      {
        heading: 'Move to League',
        subheading: list.name,
        size: 'sm',
        data: { slug: list.slug, leagues: this.leagues() },
      },
    ).closed;
    if (moved) this.load();
  }

  protected startTournament(list: TierListSummary): void {
    this.dialogs.open<StartTournamentDialogComponent, void, StartTournamentData>(
      StartTournamentDialogComponent,
      {
        heading: 'Start a Tournament',
        subheading: 'Pick the league to host it in.',
        size: 'sm',
        data: { slug: list.slug, name: list.name },
      },
    );
  }

  protected async remove(list: TierListSummary): Promise<void> {
    const confirmed = await this.dialogs.confirm(`Delete ${list.name}?`, {
      message:
        "This can't be undone. Tournaments that started from it keep their own copies.",
      confirmLabel: 'Delete',
      confirmColor: 'danger',
    });
    if (!confirmed) return;
    this.busy.set(list.slug);
    this.tierListService.remove(list.slug).subscribe({
      next: () => {
        this.busy.set(null);
        const keep = (lists: TierListSummary[]) => lists.filter((entry) => entry.id !== list.id);
        this.mine.update((lists) => (lists ? keep(lists) : null));
        this.leagueLists.update(keep);
      },
      error: (err) => {
        this.busy.set(null);
        this.toasts.error(apiErrorMessage(err, 'Could not delete that tier list.'));
      },
    });
  }
}
