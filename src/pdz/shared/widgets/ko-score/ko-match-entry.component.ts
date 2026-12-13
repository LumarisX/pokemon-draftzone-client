import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ReplayService } from '@pdz/features/tools/replay_analyzer/replay.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { isReplayUrl } from '@pdz/shared/widgets/score-entry/score-entry.model';
import { toRosterEntries } from '@pdz/shared/widgets/score-entry/score-entry.replay';
import {
  KoGraphComponent,
  KoGraphMode,
  KoGraphRosters,
} from './ko-graph.component';
import {
  KoGraph,
  KoSheets,
  KoSide,
  keepSheet,
  koGraphWinner,
  koKey,
  mergeSheet,
} from './ko-graph.model';
import { koGraphFromReplay } from './ko-graph.replay';
import {
  BestOf,
  KoMatchState,
  addKoGame,
  classicKillsFor,
  ensureKoGames,
  koSeries,
  removeKoGame,
} from './ko-match';
import {
  ResultOverride,
  ResultOverrideComponent,
} from './result-override.component';
import { TeamSheetsComponent } from './team-sheets.component';

@Component({
  selector: 'pdz-ko-match-entry',
  templateUrl: './ko-match-entry.component.html',
  styleUrl: './ko-match-entry.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    CardComponent,
    NgTemplateOutlet,
    IconComponent,
    InputDirective,
    KoGraphComponent,
    ResultOverrideComponent,
    TeamSheetsComponent,
  ],
})
export class KoMatchEntryComponent {
  readonly rosters = input.required<KoGraphRosters>();
  readonly sideNames = input.required<Record<KoSide, string>>();
  readonly mode = input<KoGraphMode>('drag');
  readonly bestOf = input<BestOf>(null);
  readonly framed = input(true);
  readonly state = model.required<KoMatchState>();
  readonly teamLinks = model<Record<KoSide, string> | null>(null);

  private readonly picked = signal(0);
  private readonly replays = inject(ReplayService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly analyzing = signal<number | null>(null);
  protected readonly analysisError = signal<string | null>(null);
  protected readonly analysisNote = signal<string | null>(null);

  protected readonly series = computed(() =>
    koSeries(this.state(), this.bestOf()),
  );

  protected readonly active = computed(() =>
    Math.min(this.picked(), this.series().games.length - 1),
  );

  protected readonly game = computed(() => this.series().games[this.active()]);

  protected readonly graph = computed(() => this.state().games[this.active()]);

  protected readonly usesClassicKills = computed(
    () => classicKillsFor(this.state(), this.active()) !== null,
  );

  protected readonly sheetRosters = computed<KoGraphRosters>(() => {
    const rosters = this.rosters();
    const sheets = this.state().sheets;
    const only = (side: KoSide) =>
      rosters[side].filter((pokemon) =>
        sheets[side].includes(koKey(side, pokemon.id)),
      );
    return { side1: only('side1'), side2: only('side2') };
  });

  protected readonly gameLabel = computed(() =>
    this.bestOf() === 1 || this.series().games.length === 1
      ? 'Match Result'
      : `Game ${this.active() + 1} Result`,
  );

  constructor() {
    effect(() => {
      const bestOf = this.bestOf();
      if (bestOf === null) return;
      const state = this.state();
      if (state.games.length < bestOf) {
        this.state.set(ensureKoGames(state, bestOf));
      }
    });
  }

  protected pick(index: number): void {
    this.picked.set(index);
  }

  protected addGame(): void {
    this.state.update(addKoGame);
    this.picked.set(this.state().games.length - 1);
  }

  protected removeGame(): void {
    const index = this.active();
    this.state.update((state) => removeKoGame(state, index));
  }

  protected setSheets(sheets: KoSheets): void {
    this.state.update((state) => ({
      ...state,
      sheets,
      games: state.games.map((graph) => keepSheet(graph, sheets)),
    }));
  }

  protected setGraph(graph: KoGraph): void {
    const index = this.active();
    this.state.update((state) => ({
      ...state,
      games: state.games.map((entry, i) => (i === index ? graph : entry)),
    }));
  }

  protected setLink(link: string): void {
    this.analysisError.set(null);
    const index = this.active();
    this.state.update((state) => ({
      ...state,
      links: state.links.map((entry, i) => (i === index ? link : entry)),
    }));
  }

  protected analyze(): void {
    if (this.analyzing() !== null) return;
    const index = this.active();
    const link = this.state().links[index]?.trim() ?? '';
    this.analysisNote.set(null);
    if (!isReplayUrl(link)) {
      this.analysisError.set('Paste a Showdown replay link first.');
      return;
    }

    this.analyzing.set(index);
    this.analysisError.set(null);

    this.replays
      .analyzeReplayV2(link)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.analyzing.set(null);
          const rosters = this.rosters();
          const result = koGraphFromReplay(data.analysis, {
            side1: toRosterEntries(rosters.side1),
            side2: toRosterEntries(rosters.side2),
          });
          if (!result) {
            this.analysisError.set('That replay does not have two players.');
            return;
          }
          const keys = {
            side1: rosters.side1.map((pokemon) => koKey('side1', pokemon.id)),
            side2: rosters.side2.map((pokemon) => koKey('side2', pokemon.id)),
          };
          this.state.update((state) => {
            const sheets: KoSheets = {
              side1: mergeSheet(
                state.sheets.side1,
                keys.side1,
                result.sheets.side1,
              ),
              side2: mergeSheet(
                state.sheets.side2,
                keys.side2,
                result.sheets.side2,
              ),
            };
            const graph = keepSheet(result.graph, sheets);
            const override =
              result.winner && result.winner !== koGraphWinner(graph, sheets)
                ? { winner: result.winner, score: null }
                : null;
            return {
              ...state,
              sheets,
              games: state.games.map((entry, i) =>
                i === index ? graph : keepSheet(entry, sheets),
              ),
              gameOverrides: state.gameOverrides.map((entry, i) =>
                i === index ? override : entry,
              ),
              classicKills: state.classicKills.map((entry, i) =>
                i === index ? null : entry,
              ),
            };
          });
          if (result.attributed < result.total) {
            this.analysisNote.set(
              `Matched ${result.attributed} of ${result.total} KOs. Draw the rest.`,
            );
          }
        },
        error: (error) => {
          this.analyzing.set(null);
          this.analysisError.set(
            apiErrorMessage(error, 'Could not read that replay.'),
          );
        },
      });
  }

  protected setGameOverride(override: ResultOverride | null): void {
    const index = this.active();
    this.state.update((state) => ({
      ...state,
      gameOverrides: state.gameOverrides.map((entry, i) =>
        i === index ? override : entry,
      ),
    }));
  }
}
