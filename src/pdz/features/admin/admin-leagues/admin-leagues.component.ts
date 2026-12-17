import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ADMIN_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  leagueLink,
  tournamentLink,
} from '@pdz/features/leagues-home/leagues-home.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SortHeaderComponent } from '@pdz/shared/data/sort/sort-header.component';
import { Sort, SortDirective } from '@pdz/shared/data/sort/sort.directive';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { Subscription } from 'rxjs';
import { AdminNavComponent } from '../admin-nav.component';
import {
  AdminPerson,
  AdminService,
  BucketUnit,
  LeagueMetric,
  LeagueOverview,
  LeagueTimeSeries,
} from '../admin.service';
import { AdminStatsComponent } from '../charts/admin-stats.component';
import { BreakdownComponent } from '../charts/breakdown.component';
import {
  BUCKET_LABELS,
  BUCKETS,
  inRange,
  localDay,
  presetStart,
  RANGE_PRESETS,
  RangePreset,
  total,
} from '../charts/chart-range';
import { TimeSeriesChartComponent } from '../charts/time-series-chart.component';
import {
  activityText,
  attentionText,
  filterTournaments,
  funnelRows,
  overviewStats,
  recentStats,
  sortTournaments,
  TournamentFilter,
  TournamentSort,
} from './admin-leagues.model';

type LeaguesView = 'overview' | 'tournaments';

const PAGE_SIZE = 50;

const METRICS: { value: LeagueMetric; label: string; unit: string }[] = [
  { value: 'matches', label: 'Matches', unit: 'matches played' },
  { value: 'picks', label: 'Picks', unit: 'draft picks' },
  { value: 'signUps', label: 'Sign-Ups', unit: 'sign-ups' },
  { value: 'tournaments', label: 'Tournaments', unit: 'new tournaments' },
];

@Component({
  selector: 'pdz-admin-leagues',
  imports: [
    AdminNavComponent,
    AdminStatsComponent,
    BreakdownComponent,
    ButtonComponent,
    CardComponent,
    DatePipe,
    DecimalPipe,
    EmptyStateComponent,
    FieldComponent,
    HelpComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    RouterLink,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
    SortDirective,
    SortHeaderComponent,
    TimeSeriesChartComponent,
  ],
  templateUrl: './admin-leagues.component.html',
  styleUrl: './admin-leagues.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLeaguesComponent {
  private readonly admin = inject(AdminService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap);
  private seriesRequest?: Subscription;

  protected readonly accountsLink = ['/', ADMIN_PATH, 'accounts'];
  protected readonly leagueLink = leagueLink;
  protected readonly tournamentLink = tournamentLink;
  protected readonly attentionText = attentionText;

  protected readonly overview = signal<LeagueOverview | null>(null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly view = computed<LeaguesView>(() =>
    this.params()?.get('view') === 'tournaments' ? 'tournaments' : 'overview',
  );

  protected readonly stats = computed(() => {
    const overview = this.overview();
    return overview ? overviewStats(overview) : [];
  });
  protected readonly recent = computed(() => {
    const overview = this.overview();
    return overview ? recentStats(overview) : [];
  });
  protected readonly funnel = computed(() => {
    const overview = this.overview();
    return overview ? funnelRows(overview) : [];
  });

  protected readonly metrics = METRICS;
  protected readonly metric = signal<LeagueMetric>('matches');
  protected readonly unit = computed(
    () => METRICS.find(({ value }) => value === this.metric())?.unit ?? '',
  );
  protected readonly rangePresets = RANGE_PRESETS;
  protected readonly rangePreset = signal<RangePreset>('6m');
  protected readonly buckets = BUCKETS;
  protected readonly bucketLabels = BUCKET_LABELS;
  protected readonly bucket = signal<BucketUnit>('week');
  protected readonly series = signal<LeagueTimeSeries | null>(null);
  protected readonly seriesError = signal<string | null>(null);

  protected readonly points = computed(() => {
    const series = this.series();
    if (!series) return [];
    const today = localDay(new Date());
    const preset = this.rangePreset();
    const from = preset === 'all' ? '' : presetStart(preset, new Date(today));
    return series[this.metric()].filter(inRange(from, today, series.bucket));
  });
  protected readonly pointsTotal = computed(() => total(this.points()));

  protected readonly filter = signal<TournamentFilter>('attention');
  protected readonly query = signal('');
  protected readonly sort = signal<{
    by: TournamentSort;
    direction: 'asc' | 'desc';
  }>({ by: 'activity', direction: 'desc' });
  protected readonly limit = signal(PAGE_SIZE);

  protected readonly filters = computed<
    { value: TournamentFilter; label: string }[]
  >(() => {
    const rows = this.overview()?.tournaments ?? [];
    const flagged = filterTournaments(rows, 'attention', '').length;
    return [
      { value: 'attention', label: `Flagged (${flagged})` },
      { value: 'active', label: 'Active' },
      { value: 'completed', label: 'Completed' },
      { value: 'all', label: 'All' },
    ];
  });

  protected readonly matching = computed(() => {
    const { by, direction } = this.sort();
    return sortTournaments(
      filterTournaments(
        this.overview()?.tournaments ?? [],
        this.filter(),
        this.query(),
      ),
      by,
      direction,
    );
  });
  protected readonly rows = computed(() => {
    const now = new Date(this.overview()?.generatedAt ?? Date.now());
    return this.matching()
      .slice(0, this.limit())
      .map((row) => ({
        ...row,
        activity: activityText(row.lastActivityAt, now),
      }));
  });

  protected readonly emptyMessage = computed(() => {
    if (this.query().trim()) return 'No tournaments match that search.';
    return this.filter() === 'attention'
      ? 'Nothing needs attention.'
      : 'No tournaments here yet.';
  });

  constructor() {
    this.load();
    this.loadSeries();
  }

  protected load(): void {
    this.loadError.set(null);
    this.admin.getLeagueOverview().subscribe({
      next: (overview) => this.overview.set(overview),
      error: (error) =>
        this.loadError.set(
          apiErrorMessage(error, 'Could not load the league overview.'),
        ),
    });
  }

  protected loadSeries(): void {
    this.seriesError.set(null);
    this.seriesRequest?.unsubscribe();
    this.seriesRequest = this.admin
      .getLeagueTimeSeries(this.bucket())
      .subscribe({
        next: (series) => this.series.set(series),
        error: (error) =>
          this.seriesError.set(
            apiErrorMessage(error, 'Could not load the activity chart.'),
          ),
      });
  }

  protected setView(view: LeaguesView | undefined): void {
    if (!view) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view: view === 'overview' ? null : view },
      replaceUrl: true,
    });
  }

  protected setMetric(metric: LeagueMetric | undefined): void {
    if (metric) this.metric.set(metric);
  }

  protected setPreset(preset: RangePreset | undefined): void {
    if (preset) this.rangePreset.set(preset);
  }

  protected setBucket(bucket: BucketUnit | undefined): void {
    if (!bucket || bucket === this.bucket()) return;
    this.bucket.set(bucket);
    this.loadSeries();
  }

  protected setFilter(filter: TournamentFilter | undefined): void {
    if (!filter) return;
    this.filter.set(filter);
    this.limit.set(PAGE_SIZE);
  }

  protected search(query: string): void {
    this.query.set(query);
    this.limit.set(PAGE_SIZE);
  }

  protected onSort({ active, direction }: Sort): void {
    this.sort.set({
      by: active as TournamentSort,
      direction: direction || 'desc',
    });
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGE_SIZE);
  }

  protected accountParams(owner: AdminPerson) {
    return { account: owner.profileId };
  }
}
