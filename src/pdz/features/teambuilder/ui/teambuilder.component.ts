import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import type { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import type { MatchupPageConfig } from '@pdz/features/drafts/matchup-overview/matchup-page.config';
import {
  matchupIdFrom,
  MatchupService,
} from '@pdz/features/drafts/matchup-overview/matchup.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import type { Stat } from '@pdz/sets';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  EMPTY,
  map,
  switchMap,
} from 'rxjs';
import { MatchupStore } from '../state/matchup-store';
import { TeamStore } from '../state/team-store';
import { OpponentSetsComponent } from './opponent-sets.component';
import { SetDetailsComponent } from './set-details.component';
import { SetMovesComponent } from './set-moves.component';
import { SetSpeedComponent } from './set-speed.component';
import { SetStatsComponent } from './set-stats.component';
import { TeamListComponent } from './team-list.component';
import { TeamTransferComponent } from './team-transfer.component';

const LEAVE_WAIT_MS = 2000;

@Component({
  selector: 'pdz-teambuilder',
  imports: [
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    OpponentSetsComponent,
    PageComponent,
    PageHeaderComponent,
    SetDetailsComponent,
    SetMovesComponent,
    SetSpeedComponent,
    SetStatsComponent,
    SkeletonLayoutComponent,
    TeamListComponent,
    TeamTransferComponent,
  ],
  providers: [TeamStore, MatchupStore],
  templateUrl: './teambuilder.component.html',
  styleUrl: './teambuilder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeambuilderComponent implements GuardsUnsavedChanges {
  protected readonly builder = inject(MatchupStore);
  protected readonly store = this.builder.team;
  protected readonly koChanges = (stat: Stat, totals: readonly number[]) =>
    this.builder.koChangesFor(stat, totals);
  private readonly matchups = inject(MatchupService);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(DialogService);

  private readonly loadError = signal<string | null>(null);
  private readonly retries = new BehaviorSubject<void>(undefined);

  protected readonly error = computed(
    () => this.loadError() ?? this.builder.error(),
  );
  protected readonly versus = computed(() => {
    const [mine, theirs] = this.builder.matchup()?.summary ?? [];
    return mine && theirs
      ? `${mine.teamName} vs ${theirs.teamName}`
      : undefined;
  });
  protected readonly status = computed(() => {
    if (this.store.signedOut()) return 'Sign in to save your sets';
    switch (this.store.status()) {
      case 'saving':
        return 'Saving…';
      case 'saved':
        return 'Saved';
      default:
        return '';
    }
  });

  constructor() {
    combineLatest([this.route.data, this.route.params, this.retries])
      .pipe(
        switchMap(([data, params]) => {
          const { source } = data['matchup'] as MatchupPageConfig;
          this.loadError.set(null);
          this.builder.matchup.set(null);
          return this.matchups.loadFor(source, params).pipe(
            map((matchup) => ({ id: matchupIdFrom(source, params), matchup })),
            catchError((error: unknown) => {
              this.loadError.set(
                apiErrorMessage(error, 'Could not load this matchup.'),
              );
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(
        ({ id, matchup }) =>
          void this.builder.open({ type: 'matchup', id }, matchup),
      );

    const resuming = effect(() => {
      if (!this.builder.ready()) return;
      const query = this.route.snapshot.queryParamMap;
      const foe = query.get('foe');
      untracked(() =>
        this.builder.resume(
          query.get('set'),
          foe === null ? null : Number(foe),
        ),
      );
      resuming.destroy();
    });
  }

  protected retry(): void {
    if (this.loadError()) this.retries.next();
    else this.builder.reopen();
  }

  async canDeactivate(): Promise<boolean> {
    await Promise.race([
      this.store.settle(),
      new Promise((resolve) => setTimeout(resolve, LEAVE_WAIT_MS)),
    ]);
    if (!this.store.unsafe()) return true;
    return this.dialog.confirm('Leave without saving?', {
      message: 'Your sets could not be saved and will be lost.',
      confirmLabel: 'Discard Sets',
      confirmColor: 'danger',
    });
  }
}
