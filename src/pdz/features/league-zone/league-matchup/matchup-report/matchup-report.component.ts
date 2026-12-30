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
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { KoSide } from '@pdz/shared/widgets/ko-score/ko-graph.model';
import {
  KoMatchState,
  koMatchState,
  koMatchWarnings,
} from '@pdz/shared/widgets/ko-score/ko-match';
import { KoMatchEntryComponent } from '@pdz/shared/widgets/ko-score/ko-match-entry.component';
import { KoSeriesBarComponent } from '@pdz/shared/widgets/ko-score/ko-series-bar.component';
import { confirmScoreEntry } from '@pdz/shared/widgets/score-entry/score-entry-warnings-dialog.component';
import {
  LOG_REASON_HINT,
  LOG_REASON_LABEL,
  LOG_REASON_MAX,
} from '@pdz/features/league-zone/tournament-log/tournament-log.service';
import { MatchupDetail } from '../league-matchup.model';
import {
  KoReportSeed,
  koReportPayload,
  koReportSeed,
  koRosters,
  koSideMap,
  koSideNames,
} from './matchup-report.ko';

const SHEET_SIZE = 6;

@Component({
  selector: 'pdz-matchup-report',
  imports: [
    ButtonComponent,
    FieldComponent,
    InputDirective,
    KoMatchEntryComponent,
    KoSeriesBarComponent,
  ],
  templateUrl: './matchup-report.component.html',
  styleUrl: './matchup-report.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchupReportComponent implements OnInit {
  readonly matchup = input.required<MatchupDetail>();
  readonly matchupSlug = input.required<string>();
  readonly framed = input(true);

  readonly submitted = output<void>();

  private readonly leagueService = inject(LeagueZoneService);
  private readonly dialogs = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<KoMatchState>(
    koMatchState({ side1: [], side2: [] }, []),
  );
  protected readonly pastes = signal<Record<KoSide, string>>({
    side1: '',
    side2: '',
  });
  protected readonly notes = signal('');
  protected readonly reason = signal('');
  protected readonly reasonLabel = LOG_REASON_LABEL;
  protected readonly reasonHint = LOG_REASON_HINT;
  protected readonly reasonMax = LOG_REASON_MAX;
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  private readonly seed = signal<KoReportSeed | null>(null);

  readonly dirty = computed(() => {
    const seed = this.seed();
    return (
      !!seed &&
      (this.state() !== seed.state ||
        this.notes() !== seed.notes ||
        !!this.reason() ||
        this.pastes().side1 !== seed.pastes.side1 ||
        this.pastes().side2 !== seed.pastes.side2)
    );
  });

  private readonly sideMap = computed(() =>
    koSideMap(this.matchup().viewer.side),
  );

  protected readonly rosters = computed(() =>
    koRosters(this.matchup(), this.sideMap()),
  );

  protected readonly sideNames = computed(() =>
    koSideNames(this.matchup(), this.sideMap()),
  );

  protected readonly recordsDirectly = computed(
    () => this.matchup().viewer.isOrganizer,
  );

  protected readonly changesResult = computed(
    () => this.recordsDirectly() && !!this.matchup().winner,
  );

  protected readonly submitLabel = computed(() =>
    this.recordsDirectly() ? 'Record Result' : 'Submit for Review',
  );

  protected readonly savingLabel = computed(() =>
    this.recordsDirectly() ? 'Saving…' : 'Sending…',
  );

  private readonly opponentReads = computed(
    () => !!this.matchup().viewer.opponentApproval,
  );

  protected readonly replayProblem = computed(() => {
    if (!this.matchup().viewer.requireReplays || this.recordsDirectly())
      return null;
    if (this.state().forfeit) return null;
    const { matches } = koReportPayload(this.state(), this.sideMap(), {
      pastes: this.pastes(),
    });
    if (!matches.length) return 'Enter each game and its replay link.';
    return matches.some((match) => !match.link)
      ? 'Add a replay link to every game.'
      : null;
  });

  protected readonly showNotes = computed(
    () => !this.recordsDirectly() || !!this.state().forfeit,
  );

  protected readonly notesLabel = computed(() =>
    !this.state().forfeit
      ? this.opponentReads()
        ? 'Notes (optional)'
        : 'Notes for the organizers (optional)'
      : this.recordsDirectly()
        ? 'Why did this end in a forfeit? (optional)'
        : 'Why did this end in a forfeit? (required)',
  );

  protected readonly notesPlaceholder = computed(() =>
    this.state().forfeit
      ? 'Both coaches and the organizers see this.'
      : this.opponentReads()
        ? 'Your opponent and the organizers see this.'
        : 'Anything the organizers should know…',
  );

  protected readonly needsForfeitReason = computed(
    () =>
      !this.recordsDirectly() &&
      !!this.state().forfeit &&
      !this.notes().trim(),
  );

  ngOnInit(): void {
    const seed = koReportSeed(this.matchup(), this.sideMap());
    this.seed.set(seed);
    this.state.set(seed.state);
    this.pastes.set(seed.pastes);
    this.notes.set(seed.notes);
  }

  protected setPastes(pastes: Record<KoSide, string> | null): void {
    if (pastes) this.pastes.set(pastes);
  }

  protected async submit(): Promise<void> {
    if (this.saving() || this.needsForfeitReason() || this.replayProblem())
      return;
    const warnings = koMatchWarnings(this.state(), this.sideNames(), {
      expectedSheet: SHEET_SIZE,
    });
    if (!(await confirmScoreEntry(this.dialogs, warnings, 'Submit anyway')))
      return;

    this.saving.set(true);
    this.saveError.set(null);

    const payload = koReportPayload(this.state(), this.sideMap(), {
      pastes: this.pastes(),
      notes: this.showNotes() ? this.notes() : undefined,
    });

    const reason = this.changesResult() ? this.reason().trim() : '';

    this.leagueService
      .submitMatchupReport(this.matchupSlug(), {
        ...payload,
        ...(reason ? { reason } : {}),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.submitted.emit();
        },
        error: (error) => {
          this.saving.set(false);
          this.saveError.set(
            apiErrorMessage(error, 'Failed to submit the result.'),
          );
        },
      });
  }
}
