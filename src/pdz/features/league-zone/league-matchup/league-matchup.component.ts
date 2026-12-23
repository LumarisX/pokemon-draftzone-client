import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { ApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { TeamSlot, VersusSide, orderForViewer } from '@pdz/core/utils/versus';
import { LeagueChatComponent } from '@pdz/features/league-zone/league-chat/league-chat.component';
import {
  DropReasonDialogComponent,
  DropReasonDialogData,
  DropReasonDialogResult,
} from '@pdz/features/league-zone/dialogs/drop-reason-dialog/drop-reason-dialog.component';
import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import {
  PowerRankings,
  RANKING_FACTORS,
  SpreadSegment,
  gradeSpread,
} from '@pdz/features/league-zone/power-rankings/power-rankings.model';
import { PowerRankingsService } from '@pdz/features/league-zone/power-rankings/power-rankings.service';
import { formatDeadlineLong } from '@pdz/features/league-zone/schedule/schedule-format';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { GradeComponent } from '@pdz/shared/data/grade/grade.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { RosterSpritesComponent } from '@pdz/shared/images/roster-sprites/roster-sprites.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { CountdownComponent } from '@pdz/shared/time/countdown/countdown.component';
import {
  MatchTimeDialogComponent,
  MatchTimeDialogData,
  MatchTimeDialogResult,
} from '@pdz/shared/time/match-time-dialog/match-time-dialog.component';
import {
  MatchupDetail,
  MatchupGame,
  MatchupSideDetail,
} from './league-matchup.model';
import {
  MatchupGamesComponent,
  hasKoNotes,
} from './matchup-games/matchup-games.component';
import { MatchupReportComponent } from './matchup-report/matchup-report.component';

type Phase = 'unscheduled' | 'scheduled' | 'review' | 'final';

type CrowdView = {
  grade: number | null;
  rank: number;
  of: number;
  ballots: number;
  spread: SpreadSegment[];
  factors: { key: string; label: string; value: number }[];
};

type FaceSide = {
  slot: TeamSlot;
  detail: MatchupSideDetail;
  you: boolean;
  logo: string | undefined;
  link: string[];
  roster: Pokemon[];
  record: { wins: number; losses: number; draws?: number } | null;
  crowd: CrowdView | null;
  discord: string | null;
};

type FooterAction = { text: string; label: string };

@Component({
  selector: 'pdz-league-matchup',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    ButtonComponent,
    CardComponent,
    CountdownComponent,
    EmptyStateComponent,
    GradeComponent,
    IconComponent,
    LeagueChatComponent,
    MatchupGamesComponent,
    MatchupReportComponent,
    MeterComponent,
    PageComponent,
    PageHeaderComponent,
    RecordComponent,
    RosterSpritesComponent,
    SectionComponent,
    SkeletonLayoutComponent,
    TeamComponent,
  ],
  templateUrl: './league-matchup.component.html',
  styleUrl: './league-matchup.component.scss',
})
export class LeagueMatchupComponent {
  private route = inject(ActivatedRoute);
  private leagueService = inject(LeagueZoneService);
  private rankingsService = inject(PowerRankingsService);
  private dialogs = inject(DialogService);
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private clock = signal(Date.now());

  private reportSection = viewChild<ElementRef<HTMLElement>>('reportSection');

  readonly matchup = signal<MatchupDetail | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly reportOpen = signal(false);
  readonly factorsOpen = signal(false);
  readonly reviewing = signal(false);
  readonly reviewError = signal<string | null>(null);
  readonly copiedDiscord = signal<string | null>(null);
  readonly schedulingError = signal<string | null>(null);

  private readonly standings = signal<League.StandingsResponse | null>(null);
  private readonly rankings = signal<PowerRankings | null>(null);

  readonly phase = computed<Phase | null>(() => {
    const m = this.matchup();
    if (!m) return null;
    if (m.winner) return 'final';
    if (m.status === 'pending') return 'review';
    return m.scheduledDate ? 'scheduled' : 'unscheduled';
  });

  readonly canAct = computed(() => {
    const viewer = this.matchup()?.viewer;
    return !!viewer && (viewer.isOrganizer || viewer.side !== null);
  });

  readonly versus = computed(() => {
    const m = this.matchup();
    return m ? orderForViewer(m.team1, m.team2, m.viewer.side) : null;
  });

  readonly sides = computed<FaceSide[]>(() => {
    const m = this.matchup();
    const v = this.versus();
    if (!m || !v) return [];
    return [v.team1, v.team2].map((side) => this.faceSide(m, side));
  });

  readonly score = computed(() => {
    const m = this.matchup();
    const v = this.versus();
    if (!m || !v) return null;
    const source = m.winner ? m.score : m.report?.score;
    if (!source) return null;
    const pick = (stored: string) =>
      stored === 'side1' ? source.team1 : source.team2;
    return { team1: pick(v.team1.stored), team2: pick(v.team2.stored) };
  });

  readonly games = computed<MatchupGame[]>(() => {
    const m = this.matchup();
    if (!m) return [];
    const phase = this.phase();
    if (phase === 'final') return m.matches;
    return phase === 'review' && this.canAct() ? (m.report?.matches ?? []) : [];
  });

  readonly hasKoNotes = computed(() => hasKoNotes(this.games()));

  readonly footer = computed<FooterAction | null>(() => {
    const m = this.matchup();
    const phase = this.phase();
    if (!m?.viewer.canReport || !phase) return null;
    if (phase === 'unscheduled' || phase === 'scheduled')
      return { text: 'Played this match?', label: 'Report Score' };
    if (phase === 'review' && m.viewer.side)
      return { text: 'Need to fix the report?', label: 'Resubmit' };
    if (phase === 'final' && m.viewer.isOrganizer)
      return { text: 'Need to fix the result?', label: 'Edit Result' };
    return null;
  });

  readonly canReadNotes = computed(() => {
    const m = this.matchup();
    if (!m) return false;
    return (
      m.viewer.canReview || !!m.viewer.opponentApproval || !!m.report?.forfeit
    );
  });

  readonly reviewNote = computed<string | null>(() => {
    const m = this.matchup();
    if (!m?.report || !m.viewer.side) return null;
    if (m.report.reviewer !== 'opponent')
      return m.viewer.isOrganizer ? null : 'Waiting on an organizer';
    const due = formatDeadlineLong(m.deadline);
    if (m.viewer.canApprove && !m.viewer.canReport)
      return `Check it by ${due}`;
    return m.viewer.isOrganizer ? null : `Your opponent has until ${due}`;
  });

  readonly finalLabel = computed(() => {
    const m = this.matchup();
    if (!m?.winner) return '';
    const kind =
      m.winner === 'dffl'
        ? 'Double Forfeit'
        : m.forfeit
          ? 'Forfeit'
          : m.winner === 'draw'
            ? 'Draw'
            : 'Final';
    const day = this.dayLabel(m.scheduledDate);
    return day ? `${kind} · ${day}` : kind;
  });

  private matchupSlug = '';

  constructor() {
    this.route.params.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.matchupSlug = params['matchupSlug'];
      this.load();
      this.loadExtras();
    });

    const timer = setInterval(() => this.clock.set(Date.now()), 30000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  get matchupKey(): string {
    return this.matchupSlug;
  }

  load(): void {
    if (!this.matchupSlug) return;
    this.loading.set(!this.matchup());
    this.loadError.set(null);
    this.leagueService
      .getMatchupDetail(this.matchupSlug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.matchup.set(detail);
          this.loading.set(false);
        },
        error: (error) => {
          this.loadError.set(
            apiErrorMessage(error, 'Could not load this matchup.'),
          );
          this.loading.set(false);
        },
      });
  }

  private loadExtras(): void {
    this.leagueService
      .getStandings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (standings) => this.standings.set(standings),
        error: () => this.standings.set(null),
      });
    this.rankingsService
      .load()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rankings) => this.rankings.set(rankings),
        error: () => this.rankings.set(null),
      });
  }

  headline(m: MatchupDetail): string {
    return m.round?.name || m.label || m.stage.name || 'Matchup';
  }

  eyebrow(m: MatchupDetail): string {
    const parts = [m.stage.name];
    if (m.round?.name && m.label) parts.push(m.label);
    return parts.filter(Boolean).join(' · ');
  }

  ownTeamIds(m: MatchupDetail): string[] {
    const side = m.viewer.side;
    if (!side) return [];
    return [side === 'side1' ? m.team1.id : m.team2.id];
  }

  chatPlaceholder(m: MatchupDetail): string {
    if (!m.viewer.side) return 'Message both coaches…';
    const opponent = m.viewer.side === 'side1' ? m.team2 : m.team1;
    return `Message ${opponent.coach || opponent.name}…`;
  }

  ordinal(place: number): string {
    const suffix = ['th', 'st', 'nd', 'rd'];
    const whole = Math.round(place);
    const mod = whole % 100;
    return whole + (suffix[(mod - 20) % 10] ?? suffix[mod] ?? suffix[0]);
  }

  localTime(side: MatchupSideDetail): string | null {
    if (!side.timezone) return null;
    this.clock();
    try {
      return new Date().toLocaleTimeString('en-US', {
        timeZone: side.timezone,
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      });
    } catch {
      return null;
    }
  }

  dayLabel(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  timeLabel(raw: string | null | undefined): string | null {
    if (!raw) return null;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  copyDiscord(name: string): void {
    navigator.clipboard
      .writeText(name)
      .then(() => {
        this.copiedDiscord.set(name);
        setTimeout(() => {
          if (this.copiedDiscord() === name) this.copiedDiscord.set(null);
        }, 2000);
      })
      .catch(() => this.copiedDiscord.set(null));
  }

  toggleFactors(): void {
    this.factorsOpen.update((open) => !open);
  }

  async editMatchTime(m: MatchupDetail): Promise<void> {
    const opponent = m.viewer.side === 'side2' ? m.team1 : m.team2;
    const own = m.viewer.side === 'side2' ? m.team2 : m.team1;

    const result = await this.dialogs.open<
      MatchTimeDialogComponent,
      MatchTimeDialogResult,
      MatchTimeDialogData
    >(MatchTimeDialogComponent, {
      heading: m.scheduledDate ? 'Edit Match Time' : 'Set Match Time',
      subheading: `${m.team1.name} vs ${m.team2.name}`,
      size: 'lg',
      data: {
        opponentName: opponent.name,
        scheduledDate: m.scheduledDate ?? null,
        opponentTimezone: opponent.timezone,
        localTimezone: m.viewer.side ? own.timezone : null,
      },
    }).closed;

    if (!result) return;

    this.schedulingError.set(null);
    this.leagueService
      .setMatchupSchedule(this.matchupSlug, result.scheduledDate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.load(),
        error: (error) =>
          this.schedulingError.set(
            apiErrorMessage(error, 'Could not save the match time.'),
          ),
      });
  }

  toggleReport(): void {
    if (this.reportOpen()) {
      this.reportOpen.set(false);
      return;
    }
    this.reportOpen.set(true);
    afterNextRender(
      () =>
        this.reportSection()?.nativeElement.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        }),
      { injector: this.injector },
    );
  }

  onReported(): void {
    this.reportOpen.set(false);
    this.load();
  }

  review(decision: 'approve' | 'reject'): void {
    if (this.reviewing()) return;
    this.reviewing.set(true);
    this.reviewError.set(null);
    this.leagueService
      .reviewMatchupReport(
        this.matchupSlug,
        decision,
        this.matchup()?.report,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.reviewing.set(false);
          this.load();
        },
        error: (error) => {
          this.reviewing.set(false);
          this.reviewError.set(
            apiErrorMessage(error, 'Could not review the report.'),
          );
          if (error instanceof ApiError && error.status === 409) this.load();
        },
      });
  }

  async dispute(): Promise<void> {
    const submittedAt = this.matchup()?.report?.submittedAt;
    if (!submittedAt || this.reviewing()) return;
    const result = await this.dialogs.open<
      DropReasonDialogComponent,
      DropReasonDialogResult,
      DropReasonDialogData
    >(DropReasonDialogComponent, {
      heading: 'Dispute This Result?',
      size: 'sm',
      data: {
        message: 'An organizer will decide the result.',
        confirmLabel: 'Dispute Result',
        cancelLabel: 'Cancel',
        hint: 'Your opponent and the organizers see it.',
      },
    }).closed;
    if (!result) return;

    this.reviewing.set(true);
    this.reviewError.set(null);
    this.leagueService
      .disputeMatchupReport(this.matchupSlug, submittedAt, result.reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.reviewing.set(false);
          this.load();
        },
        error: (error) => {
          this.reviewing.set(false);
          this.reviewError.set(
            apiErrorMessage(error, 'Could not dispute the result.'),
          );
          if (error instanceof ApiError && error.status === 409) this.load();
        },
      });
  }

  private faceSide(
    m: MatchupDetail,
    side: VersusSide<MatchupSideDetail>,
  ): FaceSide {
    const detail = side.value;
    const discord = detail.discordName?.trim().replace(/^@/, '') || null;
    return {
      slot: side.slot,
      detail,
      you: side.you,
      logo: getTeamLogoSrc(detail.logo),
      link: this.teamPath(detail.slug),
      roster: detail.draft.map(({ id }) => ({ id, name: getNameByPid(id) })),
      record: this.recordFor(m, detail.id),
      crowd: this.crowdFor(detail.id),
      discord: side.you ? null : discord,
    };
  }

  private recordFor(
    m: MatchupDetail,
    teamId: string,
  ): FaceSide['record'] {
    const view = this.standings()?.views[m.stage.slug];
    const row = view?.teamStandings.teams.find((team) => team.id === teamId);
    if (!row) return null;
    return { wins: row.wins, losses: row.losses, draws: row.draws };
  }

  private crowdFor(teamId: string): CrowdView | null {
    const rankings = this.rankings();
    const crowd = rankings?.crowd.find((row) => row.team === teamId);
    if (!rankings || !crowd?.ballots || crowd.rank == null) return null;
    return {
      grade: crowd.median,
      rank: crowd.rank,
      of: rankings.crowd.filter((row) => row.rank != null).length,
      ballots: crowd.ballots,
      spread: [...gradeSpread(crowd.distribution)],
      factors: RANKING_FACTORS.flatMap((factor) => {
        const value = crowd.factors[factor.key];
        return value == null
          ? []
          : [{ key: factor.key, label: factor.label, value }];
      }),
    };
  }

  private teamPath(teamSlug: string): string[] {
    return [
      '/',
      LEAGUE_ZONE_PATH,
      this.leagueService.leagueSlug() ?? '',
      'tournaments',
      this.leagueService.tournamentSlug() ?? '',
      'teams',
      teamSlug,
    ];
  }
}
