import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueManageService } from '@pdz/features/league-zone/league-manage/league-manage.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { plural } from '@pdz/features/league-zone/schedule/schedule-format';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MatchupComponent } from '@pdz/shared/data/matchup/matchup.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { map } from 'rxjs';
import { ResultDetailComponent } from './result-detail.component';
import {
  ResultRow,
  activeRoundIndex,
  nextSlug,
  searchGroups,
  toResultRounds,
  todoGroups,
  weekGroups,
  weekProgress,
} from './results.model';

type ResultsView = 'todo' | 'week';

@Component({
  selector: 'pdz-league-manage-results',
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    InputDirective,
    MatchupComponent,
    PageComponent,
    PageHeaderComponent,
    ResultDetailComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './league-manage-results.component.html',
  styleUrl: './league-manage-results.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueManageResultsComponent implements GuardsUnsavedChanges {
  private readonly manageService = inject(LeagueManageService);
  private readonly leagueService = inject(LeagueZoneService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly detail = viewChild(ResultDetailComponent);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly completed = signal(false);
  protected readonly view = signal<ResultsView>('todo');
  protected readonly query = signal('');
  protected readonly pickedWeek = signal<number | null>(null);
  protected readonly revision = signal(0);

  private readonly schedule = signal<League.ScheduleRound[]>([]);
  private readonly currentRoundIndex = signal(-1);
  private readonly loadedAt = signal(Date.now());

  protected readonly weekProgress = weekProgress;

  protected readonly picked = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('match'))),
    { initialValue: null },
  );

  protected readonly rounds = computed(() => toResultRounds(this.schedule()));

  private readonly rows = computed(() =>
    this.rounds().flatMap((round) => round.rows),
  );

  protected readonly total = computed(() => this.rows().length);

  protected readonly progress = computed(() => {
    const total = this.total();
    if (!total) return null;
    const finished = this.rounds().reduce(
      (sum, round) => sum + round.finished,
      0,
    );
    return `${finished} of ${plural(total, 'match', 'matches')} finished`;
  });

  private readonly activeRound = computed(() =>
    activeRoundIndex(this.rounds(), this.currentRoundIndex()),
  );

  protected readonly weekIndex = computed(
    () => this.pickedWeek() ?? this.activeRound(),
  );

  private readonly todo = computed(() =>
    this.completed()
      ? []
      : todoGroups(this.rounds(), this.activeRound(), this.loadedAt()),
  );

  protected readonly groups = computed(() => {
    const now = this.loadedAt();
    if (this.query().trim())
      return searchGroups(this.rounds(), this.query(), now);
    if (this.view() === 'todo') return this.todo();
    const round = this.rounds()[this.weekIndex()];
    return round ? weekGroups(round, now) : [];
  });

  protected readonly emptyList = computed(() => {
    if (this.query().trim())
      return { icon: 'search_off', message: 'No team or coach matches that.' };
    if (this.view() === 'todo')
      return { icon: 'task_alt', message: 'Every result due so far is in.' };
    return { icon: 'event_busy', message: 'No matches this round.' };
  });

  protected readonly active = computed<ResultRow | null>(() => {
    const picked = this.picked();
    return (
      (picked ? this.rows().find((row) => row.slug === picked) : null) ??
      this.todo()[0]?.rows[0] ??
      null
    );
  });

  protected readonly activeRows = computed(() => {
    const row = this.active();
    return row ? [row] : [];
  });

  constructor() {
    this.load();
    this.leagueService
      .getLeagueInfo()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (info) => {
          this.completed.set(info.phase === 'completed');
          if (this.completed()) this.view.set('week');
        },
        error: () => this.completed.set(false),
      });
  }

  protected load(): void {
    const first = this.loading() || !!this.loadError();
    if (first) {
      this.loading.set(true);
      this.loadError.set(null);
    }
    this.manageService
      .getSchedule()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ rounds, currentRoundIndex }) => {
          this.schedule.set(rounds);
          this.currentRoundIndex.set(currentRoundIndex ?? -1);
          this.loadedAt.set(Date.now());
          this.loading.set(false);
          if (first && !this.todo().length) this.view.set('week');
        },
        error: (error) => {
          const message = apiErrorMessage(error, 'Could not load the matches.');
          this.loading.set(false);
          if (first) this.loadError.set(message);
          else this.toast.error(message);
        },
      });
  }

  protected async open(slug: string): Promise<void> {
    if (slug === this.picked()) return;
    if (slug !== this.active()?.slug && !(await this.canDeactivate())) return;
    this.pick(slug);
  }

  protected async close(): Promise<void> {
    if (await this.canDeactivate()) this.pick(null);
  }

  protected onSettled(slug: string): void {
    const workingThrough = this.view() === 'todo' && !this.query().trim();
    if (workingThrough) this.pick(nextSlug(this.todo(), slug));
    else this.revision.update((n) => n + 1);
    this.load();
  }

  canDeactivate(): boolean | Promise<boolean> {
    if (!this.detail()?.dirty()) return true;
    return this.dialogs.confirm('Leave this result unsaved?', {
      message: 'What you entered for this match will be lost.',
      confirmLabel: 'Leave',
      confirmColor: 'danger',
    });
  }

  private pick(slug: string | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { match: slug },
      queryParamsHandling: 'merge',
      replaceUrl: !!this.picked(),
    });
  }
}
