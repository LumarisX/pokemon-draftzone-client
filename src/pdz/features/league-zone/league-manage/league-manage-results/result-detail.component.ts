import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LEAGUE_ZONE_PATH, TOURNAMENTS_PATH } from '@pdz/core/route-paths';
import { ApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { askChangeReason } from '@pdz/features/league-zone/dialogs/change-reason-dialog/change-reason-dialog.component';
import { MatchupDetail } from '@pdz/features/league-zone/league-matchup/league-matchup.model';
import { MatchupGamesComponent } from '@pdz/features/league-zone/league-matchup/matchup-games/matchup-games.component';
import { MatchupReportComponent } from '@pdz/features/league-zone/league-matchup/matchup-report/matchup-report.component';
import { LeagueManageService } from '@pdz/features/league-zone/league-manage/league-manage.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MatchupComponent } from '@pdz/shared/data/matchup/matchup.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { formatMatchTime } from '@pdz/shared/time/timezone';
import { formatDeadlineLong } from '@pdz/features/league-zone/schedule/schedule-format';
import { chooseMatchDeadline } from './match-deadline-dialog.component';
import { ResultRow } from './results.model';

type Decision = 'approve' | 'reject';

@Component({
  selector: 'pdz-result-detail',
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    MatchupComponent,
    MatchupGamesComponent,
    MatchupReportComponent,
    SelectComponent,
    SelectOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './result-detail.component.html',
  styleUrl: './result-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultDetailComponent implements OnInit {
  readonly row = input.required<ResultRow>();
  readonly locked = input(false);

  readonly settled = output<void>();
  readonly outdated = output<void>();
  readonly matchChanged = output<void>();

  private readonly leagueService = inject(LeagueZoneService);
  private readonly manageService = inject(LeagueManageService);
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly form = viewChild(MatchupReportComponent);

  protected readonly detail = signal<MatchupDetail | null>(null);
  protected readonly loadError = signal<string | null>(null);
  private readonly formOpen = signal(false);
  protected readonly deciding = signal<Decision | null>(null);
  protected readonly ruling = signal(false);
  protected readonly movingDeadline = signal(false);
  protected readonly actionError = signal<string | null>(null);

  readonly dirty = computed(() => this.form()?.dirty() ?? false);

  protected readonly canEdit = computed(
    () => this.row().playable && !this.locked(),
  );

  protected readonly editing = computed(
    () => this.canEdit() && (this.formOpen() || this.row().state === 'missing'),
  );

  protected readonly place = computed(() => {
    const { roundName, stage, label } = this.row();
    return [roundName, stage, label].filter(Boolean).join(' · ');
  });

  protected readonly dueText = computed(() => {
    const { state, deadline, late } = this.row();
    const due = state === 'missing' ? formatDeadlineLong(deadline) : '';
    return due ? `${late ? 'Late, due' : 'Due'} ${due}` : null;
  });

  protected readonly matchupLink = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.leagueService.leagueSlug() ?? '',
    TOURNAMENTS_PATH,
    this.leagueService.tournamentSlug() ?? '',
    'matchups',
    this.row().slug,
  ]);

  protected readonly summary = computed(() => {
    const row = this.row();
    const report = row.matchup.report;
    if (row.state === 'report' && report) {
      const kind = report.forfeit ? 'a forfeit' : 'this score';
      return `${report.submittedByName} reported ${kind} on ${formatMatchTime(report.submittedAt, true)}.`;
    }
    if (row.state === 'walkover') {
      const winner = [row.team1, row.team2].find(
        (team) => team.result === 'win',
      );
      return winner
        ? `${winner.name} advances by walkover.`
        : 'Nobody advances from this match.';
    }
    if (row.state === 'recorded') return row.outcome ?? 'Final';
    return 'No result yet.';
  });

  protected readonly note = computed(() => {
    const row = this.row();
    return row.state === 'report'
      ? row.matchup.report?.notes
      : this.detail()?.forfeitReason;
  });

  protected readonly dispute = computed(() => {
    const report = this.row().matchup.report;
    if (this.row().state !== 'report' || !report?.dispute) return null;
    const { at, reason } = report.dispute;
    return {
      reason,
      lead:
        new Date(at) < new Date(report.submittedAt)
          ? 'Disputed before this version was sent.'
          : 'Disputed by the opponent.',
    };
  });

  protected readonly waiting = computed(() => {
    const row = this.row();
    return row.withOpponent
      ? `The opponent has until ${formatDeadlineLong(row.deadline)} to approve it.`
      : null;
  });

  protected readonly games = computed(() => {
    const detail = this.detail();
    if (!detail) return [];
    return this.row().state === 'report'
      ? (detail.report?.matches ?? [])
      : detail.matches;
  });

  protected readonly scoreOnly = computed(() => {
    const { state, outcome } = this.row();
    return (
      !this.games().length &&
      (state === 'report' || state === 'recorded') &&
      !outcome?.includes('Forfeit')
    );
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const row = this.row();
    if (!row.playable) return;
    this.loadError.set(null);
    this.leagueService
      .getMatchupDetail(row.slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => this.detail.set(detail),
        error: (error) =>
          this.loadError.set(
            apiErrorMessage(error, 'Could not load this match.'),
          ),
      });
  }

  protected setFormOpen(open: boolean): void {
    this.formOpen.set(open);
  }

  protected async reject(): Promise<void> {
    const confirmed = await this.dialogs.confirm('Reject this report?', {
      message: 'It is deleted, and the coaches can send a new one.',
      confirmLabel: 'Reject Report',
      confirmColor: 'danger',
    });
    if (confirmed) this.review('reject');
  }

  protected review(decision: Decision): void {
    if (this.deciding()) return;
    this.deciding.set(decision);
    this.actionError.set(null);
    const { slug, matchup } = this.row();
    this.leagueService
      .reviewMatchupReport(slug, decision, matchup.report)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.settled.emit(),
        error: (error) => {
          this.deciding.set(null);
          this.actionError.set(
            apiErrorMessage(error, 'Could not review that report.'),
          );
          if (error instanceof ApiError && error.status === 409) {
            this.load();
            this.outdated.emit();
          }
        },
      });
  }

  protected async changeDeadline(): Promise<void> {
    const { slug, team1, team2, deadline, ownDeadline } = this.row();
    const result = await chooseMatchDeadline(this.dialogs, {
      teams: `${team1.name} vs ${team2.name}`,
      deadline,
      ownDeadline,
    });
    if (!result) return;
    this.movingDeadline.set(true);
    this.actionError.set(null);
    this.manageService
      .setMatchupDeadline(slug, result.deadline, result.reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.movingDeadline.set(false);
          this.matchChanged.emit();
        },
        error: (error) => {
          this.movingDeadline.set(false);
          this.actionError.set(
            apiErrorMessage(error, 'Could not change the deadline.'),
          );
        },
      });
  }

  protected async setRuling(
    value: string,
    select: SelectComponent,
  ): Promise<void> {
    const { slug, team1, team2, matchup } = this.row();
    const current = matchup.advances ?? null;
    const advances =
      value === 'side1' || value === 'side2' || value === 'none' ? value : null;
    if (this.ruling() || advances === current) return;
    const change = await askChangeReason(this.dialogs, {
      heading: 'Change Who Advances',
      message:
        advances === null
          ? 'Whoever won advances.'
          : advances === 'none'
            ? 'Nobody advances from this match.'
            : `${advances === 'side1' ? team1.name : team2.name} advances, whatever the result.`,
      confirmLabel: 'Save',
    });
    if (!change) {
      select.value.set(current ?? '');
      return;
    }
    this.ruling.set(true);
    this.actionError.set(null);
    this.manageService
      .setMatchupAdvancement(slug, advances, change.reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.ruling.set(false);
          this.matchChanged.emit();
        },
        error: (error) => {
          this.ruling.set(false);
          select.value.set(current ?? '');
          this.actionError.set(
            apiErrorMessage(error, 'Could not change who advances.'),
          );
        },
      });
  }
}
