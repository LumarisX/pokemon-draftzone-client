import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiError } from '@pdz/core/services/api-error';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogComponent } from '@pdz/shared/dialogs/dialog/dialog.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { catchError, map, of, startWith, Subject, switchMap } from 'rxjs';
import { RANKING_FACTORS, SharedBallot } from '../power-rankings.model';
import { PowerRankingsService } from '../power-rankings.service';
import { RankingBoardComponent } from '../ranking-board/ranking-board.component';

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; data: SharedBallot };

@Component({
  selector: 'pdz-shared-ballot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    DialogComponent,
    EmptyStateComponent,
    GradeComponent,
    PageComponent,
    PageHeaderComponent,
    RankingBoardComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
  ],
  templateUrl: './shared-ballot.component.html',
  styleUrl: './shared-ballot.component.scss',
})
export class SharedBallotComponent {
  private readonly rankings = inject(PowerRankingsService);
  private readonly route = inject(ActivatedRoute);
  private readonly reload = new Subject<void>();

  protected readonly state = signal<State>({ status: 'loading' });
  protected readonly selectedId = signal<string | null>(null);

  protected readonly data = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.data : null;
  });

  protected readonly graded = computed(
    () =>
      this.data()?.ballot?.grades.filter(
        (grade) =>
          grade.grade !== null &&
          this.data()!.teams.some((team) => team.id === grade.team),
      ).length ?? 0,
  );

  protected readonly title = computed(() => {
    const data = this.data();
    if (!data) return 'Power Rankings';
    return data.isYou ? 'Your Grades' : `${data.displayName}'s Grades`;
  });

  protected readonly detail = computed(() => {
    const data = this.data();
    const ballot = data?.ballot;
    if (!data || !ballot || !this.graded()) return null;
    const parts = [`${this.graded()} of ${data.teams.length} teams graded`];
    if (ballot.updatedAt)
      parts.push(
        `updated ${new Date(ballot.updatedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })}`,
      );
    return parts.join(' · ');
  });

  protected readonly selected = computed(() => {
    const data = this.data();
    const id = this.selectedId();
    const team = data?.teams.find((entry) => entry.id === id);
    const grade = data?.ballot?.grades.find((entry) => entry.team === id);
    if (!data || !team || !grade) return null;
    const pool =
      data.pools.length > 1
        ? data.pools.find((entry) => entry.id === team.pool)?.name
        : null;
    return {
      team,
      grade: grade.grade,
      subheading: [team.coach, pool].filter(Boolean).join(' · ') || undefined,
      note: grade.note?.trim() || null,
      factors: RANKING_FACTORS.flatMap((factor) => {
        const value = grade.factors?.[factor.key];
        return value == null ? [] : [`${factor.label} ${value}/5`];
      }).join(' · '),
    };
  });

  constructor() {
    this.reload
      .pipe(
        startWith(undefined),
        switchMap(() => this.route.paramMap),
        map((params) => params.get('profileId') ?? ''),
        switchMap((profileId) =>
          this.rankings.ballot(profileId).pipe(
            map((data): State => ({ status: 'ready', data })),
            catchError((error: unknown) =>
              of<State>({
                status:
                  error instanceof ApiError && error.status === 404 ? 'missing' : 'error',
              }),
            ),
            startWith<State>({ status: 'loading' }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.state.set(state));
  }

  protected retry(): void {
    this.reload.next();
  }

  protected onDialogOpen(open: boolean): void {
    if (!open) this.selectedId.set(null);
  }
}
