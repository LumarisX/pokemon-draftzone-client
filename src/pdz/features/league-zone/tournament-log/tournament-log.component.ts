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
import { toApiError } from '@pdz/core/services/api-error';
import { TierListChangesComponent } from '@pdz/features/tier-lists/tier-list-changes/tier-list-changes.component';
import { TierListChange } from '@pdz/features/tier-lists/tier-list.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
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
  SettingChange,
  TournamentLogEntry,
  TournamentLogPage,
  TournamentLogQuery,
  TournamentLogService,
  TournamentLogTag,
} from './tournament-log.service';

type Criteria = { tags: string[]; q: string };

function sameCriteria(a: Criteria, b: Criteria): boolean {
  return a.q === b.q && a.tags.join(',') === b.tags.join(',');
}

function describe(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'None';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))
    return new Date(value).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  if (Array.isArray(value)) {
    if (!value.length) return 'None';
    return value
      .map((entry) =>
        entry && typeof entry === 'object' && 'tier' in entry
          ? `${(entry as { tier: string }).tier}: ${(entry as { required: number }).required}${
              (entry as { max: number | null }).max !== null
                ? ` (max ${(entry as { max: number }).max})`
                : ''
            }`
          : describe(entry),
      )
      .join(', ');
  }
  if (typeof value === 'object')
    return Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => `${key} ${describe(entry)}`)
      .join(', ');
  return String(value);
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

  protected readonly describe = describe;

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
  protected readonly tagById = computed(
    () => new Map(this.tags().map((tag) => [tag.id, tag])),
  );
  protected readonly entries = signal<TournamentLogEntry[] | null>(null);
  protected readonly next = signal<number | null>(null);
  private readonly visibility = signal<TournamentLogPage['visibility']>('participants');
  protected readonly state = signal<'ok' | 'hidden' | 'error'>('ok');
  protected readonly loadingMore = signal(false);
  protected readonly expanded = signal<number | null>(null);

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
            map((page): TournamentLogPage | 'hidden' | 'error' => page),
            catchError((err) =>
              of<'hidden' | 'error'>(
                toApiError(err)?.status === 403 ? 'hidden' : 'error',
              ),
            ),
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
        this.visibility.set(result.visibility);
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
    this.logService.list({ ...this.request(this.criteria()), before }).subscribe({
      next: (page) => {
        this.loadingMore.set(false);
        this.entries.update((entries) => [...(entries ?? []), ...page.entries]);
        this.next.set(page.next);
      },
      error: () => {
        this.loadingMore.set(false);
        this.toasts.error('Older entries did not load.');
      },
    });
  }

  protected toggle(entry: TournamentLogEntry): void {
    this.expanded.set(this.expanded() === entry.seq ? null : entry.seq);
  }

  protected entryTags(entry: TournamentLogEntry): TournamentLogTag[] {
    const byId = this.tagById();
    return (entry.tags ?? []).flatMap((id) => {
      const tag = byId.get(id);
      return tag ? [tag] : [];
    });
  }

  protected audienceLabel(entry: TournamentLogEntry): string | null {
    if (entry.audience === 'organizer') return 'Organizers Only';
    if (entry.audience === 'coach' && this.visibility() === 'public')
      return 'Coaches Only';
    return null;
  }

  protected hasDetails(entry: TournamentLogEntry): boolean {
    const details = entry.details;
    const settings = this.settingChanges(entry);
    return !!(
      this.tierChanges(entry).length ||
      settings.length > 3 ||
      settings.some((change) => this.valueShown(change)) ||
      details?.affectedPicks?.length ||
      details?.requirementsCleared?.length
    );
  }

  protected tierChanges(entry: TournamentLogEntry): TierListChange[] {
    return entry.type.startsWith('tier-list')
      ? ((entry.details?.changes ?? []) as TierListChange[])
      : [];
  }

  protected settingChanges(entry: TournamentLogEntry): SettingChange[] {
    return entry.type.startsWith('tier-list')
      ? []
      : ((entry.details?.changes ?? []) as SettingChange[]);
  }

  protected changeSubject(entry: TournamentLogEntry): string {
    return entry.type === 'teams.assigned' ? 'Team' : 'Setting';
  }

  protected valueShown(change: SettingChange): boolean {
    return 'before' in change || 'after' in change;
  }

  protected tierListLink(entry: TournamentLogEntry): string[] | null {
    if (!entry.target?.id || entry.target.kind !== 'tier-list') return null;
    return ['/', TIER_LIST_PATH, entry.target.id];
  }

  private request(criteria: Criteria): TournamentLogQuery {
    return { tags: criteria.tags, q: criteria.q || undefined };
  }
}
