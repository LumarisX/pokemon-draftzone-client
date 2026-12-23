import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import {
  League,
  TradeLog,
  TradeStatus,
} from '@pdz/features/league-zone/league.interface';
import { TradeCardComponent } from '@pdz/features/league-zone/trade-card/trade-card.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { Observable, finalize } from 'rxjs';

export type TradeSummary = {
  total: number;
  pending: number;
  settings?: League.TradeSettings;
  currentRoundName?: string;
};

@Component({
  selector: 'pdz-league-trade-widget',
  imports: [ButtonComponent, EmptyStateComponent, TradeCardComponent],
  templateUrl: './league-trade-widget.component.html',
  styleUrl: './league-trade-widget.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueTradeWidgetComponent implements OnInit {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  readonly withdrawableTeamId = input<string>();
  readonly teamId = input<string>();
  readonly summaryChange = output<TradeSummary>();
  readonly settled = output<void>();

  readonly tradeRounds = signal<{ name: string; trades: TradeLog[] }[] | null>(
    null,
  );
  readonly currentRoundIndex = signal(-1);
  readonly workingTradeId = signal<string | null>(null);
  readonly actionError = signal('');

  ngOnInit(): void {
    this.reload();
  }

  canWithdraw(trade: TradeLog): boolean {
    const teamId = this.withdrawableTeamId();
    if (!teamId || !trade.id || trade.status !== 'PENDING') return false;
    if (trade.awaitingTeamId === teamId) return false;
    return [trade.side1, trade.side2].some((side) => side.team?.id === teamId);
  }

  canAnswer(trade: TradeLog): boolean {
    const teamId = this.withdrawableTeamId();
    return !!teamId && !!trade.id && trade.awaitingTeamId === teamId;
  }

  withdraw(trade: TradeLog): void {
    if (trade.id)
      this.act(
        trade.id,
        this.leagueService.withdrawTrade(trade.id),
        'Could not withdraw the trade.',
      );
  }

  answer(trade: TradeLog, answer: 'accept' | 'decline'): void {
    if (trade.id)
      this.act(
        trade.id,
        this.leagueService.answerTrade(trade.id, answer),
        `Could not ${answer} the trade.`,
      );
  }

  private act(
    tradeId: string,
    request: Observable<{ message: string; status?: TradeStatus }>,
    failure: string,
  ): void {
    if (this.workingTradeId()) return;
    this.workingTradeId.set(tradeId);
    this.actionError.set('');
    request
      .pipe(
        finalize(() => this.workingTradeId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ status }) => {
          this.reload();
          if (status === 'APPROVED') this.settled.emit();
        },
        error: (err) => {
          this.actionError.set(apiErrorMessage(err, failure));
          this.reload();
        },
      });
  }

  reload(): void {
    this.leagueService
      .getTrades()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        const currentRoundIndex = data.currentRoundIndex ?? -1;
        const teamId = this.teamId();
        const rounds = [...data.rounds]
          .map((round) => ({
            ...round,
            trades: round.trades.filter((trade) =>
              teamId
                ? [trade.side1, trade.side2].some(
                    (side) => side.team?.id === teamId,
                  )
                : trade.status !== 'REJECTED',
            ),
          }))
          .filter((round) => round.trades.length)
          .reverse();
        this.currentRoundIndex.set(currentRoundIndex);
        this.tradeRounds.set(rounds);

        const trades = rounds.flatMap((round) => round.trades);
        this.summaryChange.emit({
          total: trades.length,
          pending: trades.filter((trade) => trade.status === 'PENDING').length,
          settings: data.settings,
          currentRoundName: data.rounds[currentRoundIndex]?.name,
        });
      });
  }
}
