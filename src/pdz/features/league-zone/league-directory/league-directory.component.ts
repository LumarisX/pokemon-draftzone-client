import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { injectAddLeague } from '@pdz/features/league-zone/dialogs/add-league-dialog/add-league-dialog.component';
import { LeagueCardComponent } from '@pdz/features/league-zone/league-card/league-card.component';
import { LeagueZoneService } from '../league-zone.service';
import { League } from '../league.interface';

type StatusFilter = 'all' | 'signups' | 'drafting' | 'season';

@Component({
  selector: 'pdz-league-directory',
  imports: [
    FormsModule,
    ButtonComponent,
    EmptyStateComponent,
    FieldComponent,
    InputDirective,
    LeagueCardComponent,
    PageComponent,
    PageHeaderComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './league-directory.component.html',
  styleUrl: './league-directory.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueDirectoryComponent {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly addLeague = injectAddLeague();

  private loading: Subscription | null = null;

  protected readonly all = signal<League.DirectoryLeague[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly query = signal('');
  protected readonly filter = signal<StatusFilter>('all');

  protected readonly leagues = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const filter = this.filter();
    return (this.all() ?? [])
      .filter(
        (league) =>
          filter === 'all' ||
          league.tournaments.some((tournament) => tournament.status === filter),
      )
      .filter(
        (league) =>
          !needle ||
          [
            league.name,
            ...league.tournaments.flatMap((tournament) => [
              tournament.name,
              tournament.format ?? '',
              tournament.ruleset ?? '',
            ]),
          ]
            .join(' ')
            .toLowerCase()
            .includes(needle),
      );
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.all.set(null);
    this.loading?.unsubscribe();
    this.loading = this.leagueService
      .getDirectory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ leagues }) => this.all.set(leagues),
        error: () => this.failed.set(true),
      });
  }

  protected setFilter(value: StatusFilter | undefined): void {
    this.filter.set(value ?? 'all');
  }
}
