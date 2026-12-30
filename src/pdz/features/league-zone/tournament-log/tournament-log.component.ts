import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { TierListChangesComponent } from '@pdz/features/tier-lists/tier-list-changes/tier-list-changes.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  merge,
  of,
  Subject,
  switchMap,
} from 'rxjs';
import {
  TournamentLogEntry,
  TournamentLogPage,
  TournamentLogQuery,
  TournamentLogService,
  TournamentLogTag,
} from './tournament-log.service';
import {
  byDay,
  LogItem,
  LogRow,
  SHOWN_CHANGES,
  toLogItem,
} from './tournament-log.view';

type Criteria = { tags: string[]; q: string };

function sameCriteria(a: Criteria, b: Criteria): boolean {
  return a.q === b.q && a.tags.join(',') === b.tags.join(',');
}

@Component({
  selector: 'pdz-tournament-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    ButtonComponent,
    ChipComponent,
    EmptyStateComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
    TierListChangesComponent,
  ],
  templateUrl: './tournament-log.component.html',
  styleUrl: './tournament-log.component.scss',
})
export class TournamentLogComponent {
  private readonly logService = inject(TournamentLogService);
  private readonly toasts = inject(ToastService);
  private readonly reload$ = new Subject<void>();

  protected readonly help = 'Every change organizers make to this tournament.';

  protected readonly selectedTags = signal<string[]>([]);
  protected readonly query = signal('');
  private readonly criteria = computed<Criteria>(() => ({
    tags: this.selectedTags(),
    q: this.query().trim(),
  }));
  protected readonly filtering = computed(
    () => this.criteria().tags.length > 0 || this.criteria().q !== '',
  );

  protected readonly tags = signal<TournamentLogTag[]>([]);
  protected readonly entries = signal<TournamentLogEntry[] | null>(null);
  protected readonly next = signal<number | null>(null);
  protected readonly state = signal<'ok' | 'error'>('ok');
  protected readonly loadingMore = signal(false);
  private readonly expanded = signal<ReadonlySet<number>>(new Set());
  protected readonly days = computed(() => {
    const entries = this.entries();
    return entries && byDay(entries.map(toLogItem));
  });

  constructor() {
    merge(
      toObservable(this.criteria).pipe(
        debounceTime(200),
        distinctUntilChanged(sameCriteria),
      ),
      this.reload$.pipe(map(() => this.criteria())),
    )
      .pipe(
        switchMap((criteria) => {
          this.state.set('ok');
          this.entries.set(null);
          return this.logService.list(this.request(criteria)).pipe(
            map((page): TournamentLogPage | 'error' => page),
            catchError(() => of<'error'>('error')),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if (typeof result === 'string') {
          this.state.set(result);
          return;
        }
        this.entries.set(result.entries);
        this.next.set(result.next);
        this.tags.set(result.tags);
      });
  }

  protected load(): void {
    this.reload$.next();
  }

  protected isSelected(tag: string): boolean {
    return this.selectedTags().includes(tag);
  }

  protected toggleTag(tag: string): void {
    this.selectedTags.update((tags) =>
      tags.includes(tag) ? tags.filter((id) => id !== tag) : [...tags, tag],
    );
  }

  protected clearFilters(): void {
    this.selectedTags.set([]);
    this.query.set('');
  }

  protected loadMore(): void {
    const before = this.next();
    if (before === null) return;
    this.loadingMore.set(true);
    this.logService
      .list({ ...this.request(this.criteria()), before })
      .subscribe({
        next: (page) => {
          this.loadingMore.set(false);
          this.entries.update((entries) => [
            ...(entries ?? []),
            ...page.entries,
          ]);
          this.next.set(page.next);
        },
        error: () => {
          this.loadingMore.set(false);
          this.toasts.error('Older entries did not load.');
        },
      });
  }

  protected isExpanded(item: LogItem): boolean {
    return this.expanded().has(item.seq);
  }

  protected toggle(item: LogItem): void {
    this.expanded.update((open) => {
      const next = new Set(open);
      if (!next.delete(item.seq)) next.add(item.seq);
      return next;
    });
  }

  protected shownRows(item: LogItem): LogRow[] {
    return this.isExpanded(item)
      ? item.rows
      : item.rows.slice(0, SHOWN_CHANGES);
  }

  protected hasTierDetails(item: LogItem): boolean {
    return !!(
      item.tierChanges.length ||
      item.affectedPicks.length ||
      item.requirementsCleared.length
    );
  }

  protected moreLabel(item: LogItem): string | null {
    const hidden = item.rows.length - SHOWN_CHANGES;
    if (this.hasTierDetails(item))
      return this.isExpanded(item) ? 'Hide Changes' : 'Show Changes';
    if (hidden <= 0) return null;
    return this.isExpanded(item) ? 'Show Less' : `Show ${hidden} More`;
  }

  protected tierListLink(id: string): string[] {
    return ['/', TIER_LIST_PATH, id];
  }

  private request(criteria: Criteria): TournamentLogQuery {
    return { tags: criteria.tags, q: criteria.q || undefined };
  }
}
