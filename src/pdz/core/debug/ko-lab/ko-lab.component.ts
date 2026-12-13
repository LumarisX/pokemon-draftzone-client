import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  KoGraphMode,
  KoGraphRosters,
} from '@pdz/shared/widgets/ko-score/ko-graph.component';
import { emptyKoSheets } from '@pdz/shared/widgets/ko-score/ko-graph.model';
import {
  BestOf,
  KoMatchState,
  koMatchState,
} from '@pdz/shared/widgets/ko-score/ko-match';
import { KoMatchEntryComponent } from '@pdz/shared/widgets/ko-score/ko-match-entry.component';
import { KoSeriesBarComponent } from '@pdz/shared/widgets/ko-score/ko-series-bar.component';
import { ReplayService } from '@pdz/features/tools/replay_analyzer/replay.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { isReplayUrl } from '@pdz/shared/widgets/score-entry/score-entry.model';
import {
  LAB_ROSTERS,
  LAB_SIDE_NAMES,
  LabSample,
  doublesSample,
  singlesSample,
} from './ko-lab.fixtures';

type LabContext = 'tracked' | 'matchup';

const FORMATS: Record<string, BestOf> = {
  '1': 1,
  '3': 3,
  '5': 5,
  open: null,
};

const MODES: readonly KoGraphMode[] = ['drag', 'attacker', 'victim'];

@Component({
  selector: 'pdz-ko-lab',
  imports: [
    ButtonComponent,
    FieldComponent,
    InputDirective,
    KoMatchEntryComponent,
    KoSeriesBarComponent,
    PageComponent,
    PageHeaderComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
  ],
  templateUrl: './ko-lab.component.html',
  styleUrl: './ko-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KoLabComponent {
  private readonly replays = inject(ReplayService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly rosters = signal<KoGraphRosters>(LAB_ROSTERS);
  protected readonly loadingTeams = signal(false);
  protected readonly teamsError = signal<string | null>(null);
  protected readonly replayLink = computed(
    () => this.state().links.find((link) => isReplayUrl(link)) ?? null,
  );
  protected readonly sideNames = LAB_SIDE_NAMES;
  protected readonly context = signal<LabContext>('matchup');
  protected readonly mode = signal<KoGraphMode>('drag');
  protected readonly bestOf = signal<BestOf>(null);
  protected readonly state = signal<KoMatchState>(
    this.fromSample(singlesSample()),
  );

  protected readonly format = computed(() => {
    const bestOf = this.bestOf();
    return bestOf === null ? 'open' : `${bestOf}`;
  });

  protected setContext(value: string | undefined): void {
    if (value === 'tracked' || value === 'matchup') this.context.set(value);
  }

  protected setMode(value: string | undefined): void {
    const mode = MODES.find((entry) => entry === value);
    if (mode) this.mode.set(mode);
  }

  protected setFormat(value: string | undefined): void {
    if (value && value in FORMATS) this.bestOf.set(FORMATS[value]);
  }

  protected singles(): void {
    this.rosters.set(LAB_ROSTERS);
    this.state.set(this.fromSample(singlesSample()));
  }

  protected doubles(): void {
    this.rosters.set(LAB_ROSTERS);
    this.state.set(this.fromSample(doublesSample()));
  }

  protected clear(): void {
    this.state.set(koMatchState(emptyKoSheets(), []));
  }

  protected useReplayTeams(): void {
    const link = this.replayLink();
    if (!link || this.loadingTeams()) return;
    this.loadingTeams.set(true);
    this.teamsError.set(null);
    this.replays
      .analyzeReplayV2(link)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.loadingTeams.set(false);
          const [first, second] = data.analysis.players;
          if (!first || !second) {
            this.teamsError.set('That replay does not have two players.');
            return;
          }
          const team = (player: typeof first) =>
            player.team.map((mon) => ({
              id: mon.id,
              name: getNameByPid(mon.id),
            }));
          this.rosters.set({ side1: team(first), side2: team(second) });
          this.state.set({
            ...koMatchState(emptyKoSheets(), []),
            links: [link],
          });
        },
        error: (error) => {
          this.loadingTeams.set(false);
          this.teamsError.set(
            apiErrorMessage(error, 'Could not read that replay.'),
          );
        },
      });
  }

  private fromSample(sample: LabSample): KoMatchState {
    return koMatchState(sample.sheets, sample.games);
  }
}
