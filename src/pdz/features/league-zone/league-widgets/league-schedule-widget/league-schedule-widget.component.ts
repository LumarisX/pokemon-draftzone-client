import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { MatchupCardComponent } from '@pdz/features/league-zone/matchup-card/matchup-card.component';
import { MatchupCard } from '@pdz/features/league-zone/matchup-card/matchup-card.model';
import { scheduleMatchupToCard } from '@pdz/features/league-zone/matchup-card/schedule-matchup.adapter';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';

interface ScheduleStageView {
  id: string;
  name: string;
  cards: MatchupCard[];
}

interface ScheduleRoundView {
  id: string;
  name: string;
  stages: ScheduleStageView[];
}

@Component({
  selector: 'pdz-league-schedule-widget',
  imports: [EmptyStateComponent, MatchupCardComponent],
  templateUrl: './league-schedule-widget.component.html',
  styleUrl: './league-schedule-widget.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueScheduleWidgetComponent implements OnInit {
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  readonly scheduleRounds = signal<ScheduleRoundView[] | undefined>(undefined);

  ngOnInit(): void {
    this.leagueService
      .getSchedule()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          const base = [
            '/',
            LEAGUE_ZONE_PATH,
            this.leagueService.leagueSlug() ?? '',
            'tournaments',
            this.leagueService.tournamentSlug() ?? '',
          ];
          const rounds = data.rounds.map((round) => ({
            id: round._id,
            name: round.name,
            stages: round.stages.map((stage) => ({
              id: stage._id,
              name: stage.name,
              cards: stage.matchups.map((matchup) =>
                scheduleMatchupToCard(matchup, base, round.matchDeadline),
              ),
            })),
          }));
          this.scheduleRounds.set(rounds);
        },
        error: () => {
          this.scheduleRounds.set([]);
        },
      });
  }
}
