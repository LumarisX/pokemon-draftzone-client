import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DRAFT_AREA, draftLinks } from '@pdz/features/drafts/draft-area';
import { DraftService } from '@pdz/features/drafts/draft-overview/draft.service';
import {
  Match,
  MatchSide,
  MatchStatTuple,
  MatchTeam,
  Matchup,
  ScorePatch,
} from '@pdz/features/drafts/matchup-overview/matchup.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { KoGraphRosters } from '@pdz/shared/widgets/ko-score/ko-graph.component';
import {
  KoGraph,
  KoKills,
  KoSheets,
  KoSide,
  keepSheet,
  koGraphFromStatuses,
  koIdOf,
  koKey,
  koKills,
  koStatus,
  koSurvivors,
  kosFromKoGraph,
  orderedSheet,
} from '@pdz/shared/widgets/ko-score/ko-graph.model';
import {
  KoMatchState,
  KoSeries,
  classicKillsFor,
  koMatchState,
  koMatchWarnings,
  koSeries,
  scoreWinner,
  storedOverride,
} from '@pdz/shared/widgets/ko-score/ko-match';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { confirmScoreEntry } from '@pdz/shared/widgets/score-entry/score-entry-warnings-dialog.component';
import { KoMatchEntryComponent } from '@pdz/shared/widgets/ko-score/ko-match-entry.component';
import { KoSeriesBarComponent } from '@pdz/shared/widgets/ko-score/ko-series-bar.component';
import {
  ResultOverride,
  resolveResult,
} from '@pdz/shared/widgets/ko-score/result-override.component';

const SIDE_OF: Record<KoSide, MatchSide> = { side1: 'a', side2: 'b' };

const NO_KILLS: KoKills = { direct: 0, indirect: 0, teammate: 0 };

function sideOf(side: MatchSide | null | undefined): KoSide | null {
  return side === 'a' ? 'side1' : side === 'b' ? 'side2' : null;
}

@Component({
  selector: 'pdz-opponent-score',
  templateUrl: './opponent-score.component.html',
  styleUrl: './opponent-score.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    KoMatchEntryComponent,
    KoSeriesBarComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
  ],
})
export class OpponentScoreComponent implements OnInit {
  private readonly draftService = inject(DraftService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly area = inject(DRAFT_AREA);
  private readonly dialogs = inject(DialogService);

  protected teamId = '';
  protected draftPage: string[] = [];
  protected matchupId = '';

  protected readonly matchup = signal<Matchup | null>(null);
  protected readonly state = signal<KoMatchState>(
    koMatchState({ side1: [], side2: [] }, []),
  );
  protected readonly pastes = signal<Record<KoSide, string>>({
    side1: '',
    side2: '',
  });
  protected readonly loadFailed = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly rosters = computed<KoGraphRosters>(() => {
    const matchup = this.matchup();
    return {
      side1: matchup?.aTeam.team ?? [],
      side2: matchup?.bTeam.team ?? [],
    };
  });

  protected readonly sideNames = computed<Record<KoSide, string>>(() => {
    const matchup = this.matchup();
    return {
      side1: matchup?.aTeam.teamName ?? 'Team A',
      side2: matchup?.bTeam.teamName ?? 'Team B',
    };
  });

  ngOnInit(): void {
    this.teamId = this.route.parent!.snapshot.paramMap.get('teamId') ?? '';
    this.draftPage = draftLinks(this.teamId, this.area).page;
    this.route.queryParams
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        if (!('matchup' in params)) return;
        this.matchupId = params['matchup'];
        this.fetch();
      });
  }

  protected fetch(): void {
    this.loadFailed.set(false);
    this.matchup.set(null);
    this.draftService
      .getMatchup(this.matchupId, this.teamId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.load(data),
        error: () => this.loadFailed.set(true),
      });
  }

  protected setPastes(pastes: Record<KoSide, string> | null): void {
    if (pastes) this.pastes.set(pastes);
  }

  protected async submit(): Promise<void> {
    const matchup = this.matchup();
    if (!matchup || this.saving()) return;
    const warnings = koMatchWarnings(this.state(), this.sideNames());
    if (!(await confirmScoreEntry(this.dialogs, warnings, 'Save anyway')))
      return;

    this.saving.set(true);
    this.saveError.set(null);

    this.draftService
      .scoreMatchup(this.matchupId, this.teamId, this.buildPayload(matchup))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.router.navigate(this.draftPage);
        },
        error: (error) => {
          this.saving.set(false);
          this.saveError.set(apiErrorMessage(error, 'Could not save the score.'));
        },
      });
  }

  private rosterKeys(matchup: Matchup): Record<KoSide, string[]> {
    return {
      side1: matchup.aTeam.team.map((pokemon) => koKey('side1', pokemon.id)),
      side2: matchup.bTeam.team.map((pokemon) => koKey('side2', pokemon.id)),
    };
  }

  private load(matchup: Matchup): void {
    this.matchup.set(matchup);
    this.pastes.set({
      side1: matchup.aTeam.paste ?? '',
      side2: matchup.bTeam.paste ?? '',
    });

    const keys = this.rosterKeys(matchup);
    const brought = (side: KoSide, team: (match: Match) => MatchTeam) =>
      orderedSheet(
        keys[side],
        matchup.matches.flatMap((match) =>
          (team(match)?.stats ?? []).map(([id]) => koKey(side, id)),
        ),
      );
    const sheets: KoSheets = {
      side1: brought('side1', (match) => match.aTeam),
      side2: brought('side2', (match) => match.bTeam),
    };

    const graphs = matchup.matches.map((match) => this.graphOf(match, sheets));
    const state = koMatchState(sheets, graphs);
    const single = matchup.matches.length === 1;

    this.state.set({
      ...state,
      links: matchup.matches.length
        ? matchup.matches.map((match) => match.replay ?? '')
        : state.links,
      gameOverrides: matchup.matches.length
        ? matchup.matches.map((match, index) =>
            this.storedGameOverride(
              match,
              graphs[index],
              sheets,
              single ? matchup : null,
            ),
          )
        : state.gameOverrides,
      classicKills: matchup.matches.length
        ? matchup.matches.map((match) =>
            match.kos ? null : this.classicKills(match),
          )
        : state.classicKills,
      matchOverride: single ? null : this.storedMatchOverride(matchup),
      forfeit:
        matchup.forfeitedBy === 'both'
          ? 'both'
          : sideOf(matchup.forfeitedBy ?? null),
    });
  }

  private graphOf(match: Match, sheets: KoSheets): KoGraph {
    const entries = [
      ...this.statusEntries('side1', match.aTeam),
      ...this.statusEntries('side2', match.bTeam),
    ];
    return keepSheet(koGraphFromStatuses(entries, match.kos), sheets);
  }

  private storedGameOverride(
    match: Match,
    graph: KoGraph,
    sheets: KoSheets,
    single: Matchup | null,
  ): ResultOverride | null {
    const auto = {
      side1: koSurvivors(graph, sheets.side1),
      side2: koSurvivors(graph, sheets.side2),
    };
    const storedScore = single?.scoreOverride
      ? { side1: single.scoreOverride[0], side2: single.scoreOverride[1] }
      : {
          side1: match.aTeam?.score ?? auto.side1,
          side2: match.bTeam?.score ?? auto.side2,
        };
    return storedOverride(
      { score: auto, winner: scoreWinner(auto) },
      {
        score: storedScore,
        winner:
          sideOf(single ? single.winnerOverride : match.winner) ??
          scoreWinner(storedScore),
      },
    );
  }

  private storedMatchOverride(matchup: Matchup): ResultOverride | null {
    const score = matchup.scoreOverride
      ? { side1: matchup.scoreOverride[0], side2: matchup.scoreOverride[1] }
      : null;
    const winner = sideOf(matchup.winnerOverride);
    return score || winner ? { score, winner } : null;
  }

  private statusEntries(side: KoSide, team?: MatchTeam) {
    return (team?.stats ?? []).map(([id, stat]) => ({
      key: koKey(side, id),
      status:
        stat.status ??
        (stat.deaths ? 'fainted' : stat.brought ? 'survived' : 'brought'),
    }));
  }

  private classicKills(match: Match): Record<string, KoKills> | null {
    const kills: Record<string, KoKills> = {};
    let any = false;
    for (const [side, team] of [
      ['side1', match.aTeam],
      ['side2', match.bTeam],
    ] as const) {
      for (const [id, stat] of team?.stats ?? []) {
        const entry = {
          direct: stat.kills ?? 0,
          indirect: stat.indirect ?? 0,
          teammate: stat.teammate ?? 0,
        };
        if (entry.direct || entry.indirect || entry.teammate) any = true;
        kills[koKey(side, id)] = entry;
      }
    }
    return any ? kills : null;
  }

  private buildPayload(matchup: Matchup): ScorePatch {
    const state = this.state();
    const series = koSeries(state, null);
    const pastes = this.pastes();
    return {
      aTeamPaste: pastes.side1.trim(),
      bTeamPaste: pastes.side2.trim(),
      matches: state.games.map((graph, index) => {
        const link = state.links[index]?.trim() ?? '';
        const view = series.games[index];
        const classic = classicKillsFor(state, index);
        return {
          aTeam: this.teamPayload(state, graph, classic, 'side1', view.score),
          bTeam: this.teamPayload(state, graph, classic, 'side2', view.score),
          ...(link ? { replay: link } : {}),
          ...(view.winner ? { winner: SIDE_OF[view.winner] } : {}),
          ...(classic ? {} : { kos: kosFromKoGraph(graph) }),
        };
      }),
      ...this.matchResult(state, series),
      forfeitedBy:
        state.forfeit === 'both'
          ? 'both'
          : state.forfeit
            ? SIDE_OF[state.forfeit]
            : null,
    };
  }

  private matchResult(
    state: KoMatchState,
    series: KoSeries,
  ): Pick<ScorePatch, 'scoreOverride' | 'winnerOverride'> {
    if (state.games.length === 1) {
      const game = series.games[0];
      const winner =
        game.winner === scoreWinner(game.score) ? null : game.winner;
      return {
        scoreOverride: null,
        winnerOverride: winner ? SIDE_OF[winner] : null,
      };
    }
    const override = state.matchOverride;
    const resolved = resolveResult(series.auto, override);
    return {
      scoreOverride: override?.score
        ? [override.score.side1, override.score.side2]
        : null,
      winnerOverride:
        override?.winner && resolved.winner ? SIDE_OF[resolved.winner] : null,
    };
  }

  private teamPayload(
    state: KoMatchState,
    graph: KoGraph,
    classic: Record<string, KoKills> | null,
    side: KoSide,
    score: Record<KoSide, number>,
  ): MatchTeam {
    const stats = state.sheets[side].map<MatchStatTuple>((key) => {
      const kills = classic ? (classic[key] ?? NO_KILLS) : koKills(graph, key);
      return [
        koIdOf(key),
        {
          kills: kills.direct,
          indirect: kills.indirect,
          teammate: kills.teammate,
          status: koStatus(graph, key),
        },
      ];
    });

    return { stats, score: score[side] };
  }
}
