import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DiffComponent } from '@pdz/shared/data/diff/diff.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { Subscription } from 'rxjs';
import { AdminNavComponent } from '../admin-nav.component';
import { AdminStatsComponent } from '../charts/admin-stats.component';
import { BreakdownComponent } from '../charts/breakdown.component';
import { TimeSeriesChartComponent } from '../charts/time-series-chart.component';
import {
  actionRows,
  changePercent,
  DAY_OPTIONS,
  notFoundRows,
  pageLabel,
  percent,
  redirectRows,
  usageStats,
  visitRows,
} from './admin-telemetry.model';
import {
  AdminTelemetryService,
  ReportDays,
  UsageReport,
} from './admin-telemetry.service';

const PAGES_SHOWN = 25;

@Component({
  selector: 'pdz-admin-usage',
  imports: [
    AdminNavComponent,
    AdminStatsComponent,
    BreakdownComponent,
    ButtonComponent,
    CardComponent,
    DatePipe,
    DecimalPipe,
    DiffComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
    TimeSeriesChartComponent,
  ],
  templateUrl: './admin-usage.component.html',
  styleUrl: './admin-telemetry.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsageComponent {
  private readonly telemetry = inject(AdminTelemetryService);
  private request?: Subscription;

  protected readonly dayOptions = DAY_OPTIONS;
  protected readonly days = signal<ReportDays>(30);
  protected readonly report = signal<UsageReport | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly limit = signal(PAGES_SHOWN);

  protected readonly view = computed(() => {
    const report = this.report();
    if (!report) return null;
    return {
      stats: usageStats(report),
      actions: actionRows(report),
      visits: visitRows(report),
      redirects: redirectRows(report),
      notFound: notFoundRows(report),
      pages: report.pages.slice(0, this.limit()).map((page) => ({
        ...page,
        label: pageLabel(page.name),
        change: changePercent(page),
        phoneShare: percent(page.phone, page.count),
        signedInShare: percent(page.signedIn, page.count),
      })),
    };
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.request?.unsubscribe();
    this.request = this.telemetry.usage(this.days()).subscribe({
      next: (report) => this.report.set(report),
      error: (error) =>
        this.loadError.set(
          apiErrorMessage(error, 'Could not load the usage report.'),
        ),
    });
  }

  protected setDays(days: ReportDays | undefined): void {
    if (!days || days === this.days()) return;
    this.days.set(days);
    this.limit.set(PAGES_SHOWN);
    this.load();
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + PAGES_SHOWN);
  }
}
