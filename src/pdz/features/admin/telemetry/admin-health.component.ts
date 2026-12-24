import { Clipboard } from '@angular/cdk/clipboard';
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
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { Subscription } from 'rxjs';
import { AdminNavComponent } from '../admin-nav.component';
import { AdminStatsComponent } from '../charts/admin-stats.component';
import {
  DAY_OPTIONS,
  duration,
  healthStats,
  localHours,
  pageLabel,
  perThousand,
  SOURCE_LABELS,
  stackCommand,
} from './admin-telemetry.model';
import {
  AdminTelemetryService,
  HealthReport,
  Problem,
  ReportDays,
} from './admin-telemetry.service';

type ProblemFilter = 'open' | 'fixed';

const PROBLEMS_SHOWN = 20;

@Component({
  selector: 'pdz-admin-health',
  imports: [
    AdminNavComponent,
    AdminStatsComponent,
    ButtonComponent,
    CardComponent,
    DatePipe,
    DecimalPipe,
    EmptyStateComponent,
    HelpComponent,
    PageComponent,
    PageHeaderComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './admin-health.component.html',
  styleUrl: './admin-telemetry.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminHealthComponent {
  private readonly telemetry = inject(AdminTelemetryService);
  private readonly clipboard = inject(Clipboard);
  private readonly toast = inject(ToastService);
  private request?: Subscription;

  protected readonly dayOptions = DAY_OPTIONS.filter(({ value }) => value <= 90);
  protected readonly days = signal<ReportDays>(7);
  protected readonly report = signal<HealthReport | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly filter = signal<ProblemFilter>('open');
  protected readonly limit = signal(PROBLEMS_SHOWN);
  protected readonly opened = signal<string | null>(null);
  protected readonly saving = signal<string | null>(null);

  protected readonly sourceLabels = SOURCE_LABELS;
  protected readonly duration = duration;
  protected readonly pageLabel = pageLabel;
  protected readonly perThousand = perThousand;

  protected readonly stats = computed(() => {
    const report = this.report();
    return report ? healthStats(report) : [];
  });
  protected readonly matching = computed(() =>
    (this.report()?.problems ?? []).filter(
      ({ fixed }) => fixed === (this.filter() === 'fixed'),
    ),
  );
  protected readonly problems = computed(() =>
    this.matching().slice(0, this.limit()),
  );
  protected readonly hours = computed(() => {
    const hours = localHours(this.report()?.hours ?? []);
    const most = Math.max(1, ...hours.map(({ count }) => count));
    return hours.map((row) => ({ ...row, height: (row.count / most) * 100 }));
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.request?.unsubscribe();
    this.request = this.telemetry.health(this.days()).subscribe({
      next: (report) => this.report.set(report),
      error: (error) =>
        this.loadError.set(
          apiErrorMessage(error, 'Could not load the health report.'),
        ),
    });
  }

  protected setDays(days: ReportDays | undefined): void {
    if (!days || days === this.days()) return;
    this.days.set(days);
    this.load();
  }

  protected setFilter(filter: ProblemFilter | undefined): void {
    if (!filter) return;
    this.filter.set(filter);
    this.limit.set(PROBLEMS_SHOWN);
  }

  protected showMore(): void {
    this.limit.update((limit) => limit + PROBLEMS_SHOWN);
  }

  protected toggle(key: string): void {
    this.opened.update((opened) => (opened === key ? null : key));
  }

  protected placeOf({ source, where }: Problem): string {
    return source === 'browser' ? pageLabel(where) : where;
  }

  protected browsersOf({ browsers }: Problem): string {
    return browsers.map(({ label, count }) => `${label} (${count})`).join(', ');
  }

  protected copyCommand(problem: Problem): void {
    if (this.clipboard.copy(stackCommand(problem)))
      this.toast.success('Run it in the client folder.');
    else this.toast.error('Could not copy the command.');
  }

  protected setFixed({ key }: Problem, fixed: boolean): void {
    this.saving.set(key);
    this.telemetry.setFixed(key, fixed).subscribe({
      next: () => {
        this.saving.set(null);
        this.report.update(
          (report) =>
            report && {
              ...report,
              problems: report.problems.map((problem) =>
                problem.key === key ? { ...problem, fixed } : problem,
              ),
            },
        );
      },
      error: (error) => {
        this.saving.set(null);
        this.toast.error(
          apiErrorMessage(error, 'Could not update the problem.'),
        );
      },
    });
  }
}
