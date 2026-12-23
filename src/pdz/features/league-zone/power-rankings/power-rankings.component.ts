import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Clipboard } from '@angular/cdk/clipboard';
import { ApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { AuthService } from '@pdz/core/services/auth0.service';
import { RoleService } from '@pdz/core/services/role.service';
import {
  canCopyImage,
  copyImage,
  downloadBlob,
  fileName,
} from '@pdz/core/utils/canvas-image';
import { PlannerMoveCoverageComponent } from '@pdz/features/planner/coverage/move-coverage.component';
import { PlannerTeamCoverageComponent } from '@pdz/features/planner/coverage/team-coverage.component';
import { MoveComponent } from '@pdz/features/planner/moves/moves.component';
import { PlannerSummaryComponent } from '@pdz/features/planner/summary/summary.component';
import { PlannerTypechartComponent } from '@pdz/features/planner/typechart/typechart.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { DialogComponent } from '@pdz/shared/dialogs/dialog/dialog.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { GradePickerComponent } from '@pdz/shared/inputs/grade-picker/grade-picker.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import {
  catchError,
  concatMap,
  debounceTime,
  EMPTY,
  map,
  of,
  Subject,
  tap,
} from 'rxjs';
import { injectLeagueSignedIn } from '@pdz/features/league-zone/league-viewer';
import { LeagueZoneService } from '../league-zone.service';
import { waitingMessage } from '../tournament-milestones';
import {
  BallotGrade,
  boardRows,
  crowdOrder,
  gradeSpread,
  FactorScores,
  placeTeam,
  PowerRankings,
  RankingTeam,
  setGrade,
  TeamAnalysis,
  updateGrade,
} from './power-rankings.model';
import {
  buildRankingImage,
  PowerRankingsImageService,
} from './power-rankings-image';
import { PowerRankingsService } from './power-rankings.service';
import {
  BoardPlacement,
  RankingBoardComponent,
} from './ranking-board/ranking-board.component';
import { RankingTeamPanelComponent } from './ranking-team-panel/ranking-team-panel.component';

type View = 'mine' | 'crowd';
type AnalysisEntry = TeamAnalysis | 'loading' | 'error';

const SAVE_DEBOUNCE_MS = 800;
const RANKINGS_LOCKED = 'TRN-027';
const ALL_POOLS = 'all';

@Component({
  selector: 'pdz-power-rankings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    MeterComponent,
    FormsModule,
    RouterLink,
    ButtonComponent,
    CardComponent,
    DialogComponent,
    EmptyStateComponent,
    GradeComponent,
    GradePickerComponent,
    IconComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    MoveComponent,
    PageComponent,
    PageHeaderComponent,
    PlannerMoveCoverageComponent,
    PlannerSummaryComponent,
    PlannerTeamCoverageComponent,
    PlannerTypechartComponent,
    RankingBoardComponent,
    RankingTeamPanelComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
    TeamComponent,
    TooltipDirective,
  ],
  templateUrl: './power-rankings.component.html',
  styleUrl: './power-rankings.component.scss',
})
export class PowerRankingsComponent {
  private readonly rankings = inject(PowerRankingsService);
  private readonly leagueZone = inject(LeagueZoneService);
  private readonly toasts = inject(ToastService);
  private readonly images = inject(PowerRankingsImageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly clipboard = inject(Clipboard);
  protected readonly auth = inject(AuthService);

  private readonly save$ = new Subject<void>();

  private readonly me = toSignal(inject(RoleService).me$, { initialValue: null });

  protected readonly shareProfileId = computed(() => {
    const me = isDemoLeague(this.leagueZone.leagueSlug()) ? null : this.me();
    return me?.profileId && !me.privateProfile ? me.profileId : null;
  });

  protected readonly signedIn = toSignal(injectLeagueSignedIn(), {
    initialValue: false,
  });
  private readonly info = toSignal(
    this.leagueZone.getLeagueInfo().pipe(catchError(() => of(null))),
  );
  private readonly teamParam = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('team'))),
    { initialValue: this.route.snapshot.queryParamMap.get('team') },
  );

  protected readonly data = signal<PowerRankings | null>(null);
  protected readonly state = signal<'loading' | 'ok' | 'error'>('loading');
  protected readonly grades = signal<BallotGrade[]>([]);
  protected readonly chosenView = signal<View | null>(null);
  protected readonly poolFilter = signal<string>(ALL_POOLS);
  protected readonly boardOpen = signal(false);
  protected readonly sharing = signal(false);
  protected readonly canCopy = canCopyImage();
  private readonly dirty = signal(false);
  private readonly failed = signal(false);
  private readonly analyses = signal<ReadonlyMap<string, AnalysisEntry>>(
    new Map(),
  );

  protected readonly view = computed<View>(() =>
    this.signedIn()
      ? (this.chosenView() ?? (this.locked() ? 'crowd' : 'mine'))
      : 'crowd',
  );

  protected readonly pools = computed(() => this.data()?.pools ?? []);

  protected readonly openPools = computed(() =>
    this.pools().filter((pool) => pool.open),
  );

  private readonly poolNames = computed(() =>
    this.openPools().length > 1
      ? new Map(this.pools().map((pool) => [pool.id, pool.name]))
      : null,
  );

  protected readonly teams = computed(() => {
    const teams = this.data()?.teams ?? [];
    const pool = this.poolFilter();
    return pool === ALL_POOLS
      ? teams
      : teams.filter((team) => team.pool === pool);
  });

  protected readonly teamOptions = computed(() => {
    const poolOrder = new Map(this.pools().map((pool, index) => [pool.id, index]));
    return [...this.teams()].sort(
      (a, b) =>
        (poolOrder.get(a.pool) ?? 0) - (poolOrder.get(b.pool) ?? 0) ||
        a.name.localeCompare(b.name),
    );
  });

  protected readonly crowdRows = computed(() =>
    crowdOrder(this.teams(), this.data()?.crowd ?? []),
  );

  protected readonly crowdList = computed(() =>
    this.crowdRows().map((row) => ({
      ...row,
      meta: [row.team.coach, this.poolName(row.team)]
        .filter(Boolean)
        .join(' · '),
      spread: row.crowd?.ballots ? gradeSpread(row.crowd.distribution) : [],
    })),
  );

  private readonly crowdByTeam = computed(
    () => new Map((this.data()?.crowd ?? []).map((row) => [row.team, row])),
  );

  protected readonly locked = computed(() => !!this.data()?.lockedAt);

  protected readonly lockedLabel =
    'Power Rankings lock after the first match result is submitted';

  protected readonly canShare = computed(() => {
    const shown = new Set(this.teams().map((team) => team.id));
    return this.grades().some(
      (grade) => grade.grade !== null && shown.has(grade.team),
    );
  });

  protected readonly selectedTeam = computed(() => {
    const slug = this.teamParam();
    if (!slug) return null;
    return this.data()?.teams.find((team) => team.slug === slug) ?? null;
  });

  protected readonly selectedId = computed(
    () => this.selectedTeam()?.id ?? null,
  );

  private readonly shownOrder = computed(() => {
    if (this.view() === 'crowd')
      return this.crowdRows().map((row) => row.team.id);
    const { rows, ungraded } = boardRows(this.teams(), this.grades());
    return [...rows.flatMap((row) => row.teams), ...ungraded].map(
      (team) => team.id,
    );
  });

  private readonly shownIndex = computed(() =>
    this.shownOrder().indexOf(this.selectedId() ?? ''),
  );

  protected readonly previousId = computed(
    () => this.shownOrder()[this.shownIndex() - 1] ?? null,
  );

  protected readonly nextId = computed(
    () => this.shownOrder()[this.shownIndex() + 1] ?? null,
  );

  protected readonly progress = computed(() => {
    const graded = new Set(this.grades().map((grade) => grade.team));
    const teams = this.teams();
    return {
      graded: teams.filter((team) => graded.has(team.id)).length,
      total: teams.length,
    };
  });

  protected readonly selectedGrade = computed(() => {
    const id = this.selectedId();
    return this.grades().find((grade) => grade.team === id) ?? null;
  });

  protected readonly selectedCrowd = computed(
    () => this.crowdByTeam().get(this.selectedId() ?? '') ?? null,
  );

  protected readonly analysis = computed(
    () => this.analyses().get(this.selectedId() ?? '') ?? 'loading',
  );

  protected readonly analysisData = computed(() => {
    const entry = this.analysis();
    return typeof entry === 'object' ? entry : null;
  });

  protected readonly waitingText = computed(() =>
    waitingMessage(
      "Teams can be graded once their pool's draft is done.",
      this.info(),
    ),
  );

  protected readonly saveStatus = computed(() => {
    if (this.failed())
      return { icon: 'cloud_off', label: 'Not saved', pending: false };
    if (this.dirty())
      return { icon: 'cloud_upload', label: 'Saving', pending: true };
    return { icon: 'cloud_done', label: 'Saved', pending: false };
  });

  protected readonly showSaveStatus = computed(
    () =>
      this.view() === 'mine' &&
      (this.dirty() || this.failed() || !!this.data()?.ballot),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);

    this.save$
      .pipe(
        debounceTime(SAVE_DEBOUNCE_MS),
        concatMap(() => {
          const sent = this.grades();
          return this.rankings.saveBallot(sent).pipe(
            tap((result) => {
              this.applyCrowd(result);
              this.failed.set(false);
              if (this.grades() === sent) this.dirty.set(false);
            }),
            catchError((err) => {
              this.dirty.set(false);
              this.toasts.error(
                apiErrorMessage(err, 'Your grades did not save.'),
              );
              if (err instanceof ApiError && err.code === RANKINGS_LOCKED)
                this.load();
              else this.failed.set(true);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe();

    destroyRef.onDestroy(() => {
      if (this.dirty()) this.rankings.saveBallot(this.grades()).subscribe();
    });

    effect(() => {
      const id = this.selectedId();
      if (id && !untracked(this.analyses).has(id)) this.loadAnalysis(id);
    });

    effect(() => {
      if (this.state() !== 'ok' || this.view() !== 'mine') return;
      const teams = this.teams();
      const current = this.selectedId();
      if (!teams.length || teams.some((team) => team.id === current)) return;
      const start = untracked(() => this.firstUngraded());
      if (start) this.show(start, true);
    });

    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.rankings.load().subscribe({
      next: (data) => {
        this.data.set(data);
        this.grades.set(data.ballot?.grades ?? []);
        this.state.set('ok');
      },
      error: () => this.state.set('error'),
    });
  }

  protected loadAnalysis(teamId: string): void {
    this.setAnalysis(teamId, 'loading');
    this.rankings.analysis(teamId).subscribe({
      next: (analysis) => this.setAnalysis(teamId, analysis),
      error: () => this.setAnalysis(teamId, 'error'),
    });
  }

  protected retryAnalysis(): void {
    const id = this.selectedId();
    if (id) this.loadAnalysis(id);
  }

  protected show(teamId: string | null, replace: boolean): void {
    const team = this.data()?.teams.find((entry) => entry.id === teamId);
    if (!team) return;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { team: team.slug },
      queryParamsHandling: 'merge',
      replaceUrl: replace,
    });
  }

  protected pickTeam(teamId: unknown): void {
    if (typeof teamId === 'string') this.show(teamId, true);
  }

  protected setView(view: View): void {
    this.chosenView.set(view);
    if (view === 'crowd')
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { team: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    else this.boardOpen.set(false);
  }

  protected setPool(pool: unknown): void {
    this.poolFilter.set(typeof pool === 'string' ? pool : ALL_POOLS);
  }

  protected toggleBoard(): void {
    this.boardOpen.update((open) => !open);
  }

  protected poolName(team: RankingTeam): string | null {
    return this.poolNames()?.get(team.pool) ?? null;
  }

  protected onPlaced(placement: BoardPlacement): void {
    this.edit(
      placeTeam(
        this.grades(),
        placement.team,
        placement.letter,
        placement.before,
      ),
    );
  }

  protected onGrade(grade: number | null): void {
    const id = this.selectedId();
    if (id) this.edit(setGrade(this.grades(), id, grade));
  }

  protected onFactors(factors: FactorScores | undefined): void {
    const id = this.selectedId();
    if (id) this.edit(updateGrade(this.grades(), id, { factors }));
  }

  protected onNote(note: string): void {
    const id = this.selectedId();
    if (id) this.edit(updateGrade(this.grades(), id, { note }));
  }

  protected copyLink(): void {
    const profileId = this.shareProfileId();
    if (!profileId) return;
    const path = this.router.serializeUrl(
      this.router.createUrlTree([profileId], { relativeTo: this.route }),
    );
    if (this.clipboard.copy(`${window.location.origin}${path}`))
      this.toasts.success('Link copied.');
    else this.toasts.error('Could not copy the link.');
  }

  protected copyImage(): void {
    if (this.sharing()) return;
    this.sharing.set(true);
    copyImage(this.drawImage())
      .then(() => this.toasts.success('Image copied'))
      .catch(() => this.toasts.error('Could not copy the image.'))
      .finally(() => this.sharing.set(false));
  }

  protected async downloadImage(): Promise<void> {
    if (this.sharing()) return;
    this.sharing.set(true);
    try {
      const blob = await this.drawImage();
      downloadBlob(
        blob,
        fileName(
          [this.info()?.name, 'power rankings'].filter(Boolean).join(' '),
          'png',
          'power-rankings',
        ),
      );
    } catch {
      this.toasts.error('Could not draw the image.');
    } finally {
      this.sharing.set(false);
    }
  }

  private drawImage(): Promise<Blob> {
    const pool = this.openPools().find(
      (entry) => entry.id === this.poolFilter(),
    );
    const date = new Date().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const { rows } = boardRows(this.teams(), this.grades());
    return this.images.render(
      buildRankingImage(rows, (id) => this.poolNameById(id), {
        eyebrow: this.info()?.name ?? null,
        detail: [pool?.name, date].filter(Boolean).join(' · '),
      }),
    );
  }

  private poolNameById(poolId: string): string | null {
    return this.poolFilter() === ALL_POOLS
      ? (this.poolNames()?.get(poolId) ?? null)
      : null;
  }

  private firstUngraded(): string | null {
    const graded = new Set(
      this.grades()
        .filter((grade) => grade.grade !== null)
        .map((grade) => grade.team),
    );
    const order = this.shownOrder();
    return order.find((id) => !graded.has(id)) ?? order[0] ?? null;
  }

  private edit(next: BallotGrade[]): void {
    if (this.locked()) return;
    this.grades.set(next);
    this.dirty.set(true);
    this.save$.next();
  }

  private applyCrowd(result: PowerRankings): void {
    this.data.update((data) =>
      data
        ? {
            ...data,
            crowd: result.crowd,
            lockedAt: result.lockedAt,
            ballot: result.ballot,
          }
        : result,
    );
  }

  private setAnalysis(teamId: string, entry: AnalysisEntry): void {
    this.analyses.update((map) => new Map(map).set(teamId, entry));
  }
}
