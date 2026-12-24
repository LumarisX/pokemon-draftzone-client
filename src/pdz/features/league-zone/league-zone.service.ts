import { effect, inject, Injectable, signal } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  ResolveEnd,
  Router,
} from '@angular/router';
import {
  League,
  TradeData,
  TradeLog,
  TradeStatus,
} from '@pdz/features/league-zone/league.interface';
import { TournamentBracket } from '@pdz/features/league-zone/schedule/tournament-bracket.model';
import {
  ChatChannel,
  ChatMessage,
  ChatReport,
  ChatReportResolution,
  ChatRoom,
} from '@pdz/features/league-zone/league-chat/league-chat.model';
import {
  MatchupDetail,
  MatchupReportPayload,
} from '@pdz/features/league-zone/league-matchup/league-matchup.model';
import {
  RulesContent,
  RulesPage,
} from '@pdz/features/league-zone/league-rules-overview/rules.types';
import {
  OrganizedTournament,
  TournamentDetails,
} from '@pdz/features/league-zone/league.model';
import { Observable } from 'rxjs';
import { filter, map, tap } from 'rxjs/operators';
import { isDemoLeague } from '@pdz/core/demo/demo-league';
import { ApiService } from '@pdz/core/services/api.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { TeamIdentityPayload } from '@pdz/features/league-zone/team-identity/team-identity.model';
import {
  PresignedUpload,
  UploadService,
} from '@pdz/core/services/upload.service';

const ROOTPATH = 'leagues';

export interface TeamNaming {
  teamName: string;
  baseName: string;
  logo: string | null;
  nameLocked: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class LeagueZoneService {
  private apiService = inject(ApiService);
  private uploadService = inject(UploadService);
  private router = inject(Router);
  private eventStream = inject(EventStreamService);

  leagueSlug = signal<string | null>(null);
  tournamentSlug = signal<string | null>(null);
  poolSlug = signal<string | null>(null);
  stageSlug = signal<string | null>(null);
  teamSlug = signal<string | null>(null);

  constructor() {
    this.applyRoute(this.router.routerState.snapshot.root);
    this.router.events
      .pipe(
        map((event) => {
          if (event instanceof ResolveEnd) return event.state.root;
          if (
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError
          )
            return this.router.routerState.snapshot.root;
          return null;
        }),
        filter((root): root is ActivatedRouteSnapshot => root !== null),
      )
      .subscribe((root) => this.applyRoute(root));

    effect(() => {
      const leagueSlug = this.leagueSlug();
      const tournamentSlug = this.tournamentSlug();
      if (leagueSlug && tournamentSlug && !isDemoLeague(leagueSlug))
        this.eventStream.open(
          `${ROOTPATH}/${leagueSlug}/tournaments/${tournamentSlug}/draft-events`,
        );
      else this.eventStream.close();
    });
  }

  private applyRoute(root: ActivatedRouteSnapshot): void {
    let route = root;
    while (route.firstChild) route = route.firstChild;
    const params = route.paramMap;
    this.leagueSlug.set(params.get('leagueSlug'));
    this.tournamentSlug.set(params.get('tournamentSlug'));
    this.poolSlug.set(params.get('poolSlug'));
    this.stageSlug.set(params.get('stageSlug'));
    this.teamSlug.set(params.get('teamSlug'));
  }

  getTournamentsList() {
    return this.apiService.get<{
      tournaments: TournamentDetails[];
      organizing?: OrganizedTournament[];
    }>(ROOTPATH);
  }

  completeMySeason(leagueSlug: string, tournamentSlug: string) {
    return this.apiService.post(
      `${ROOTPATH}/${leagueSlug}/tournaments/${tournamentSlug}/my-team/completed`,
      {},
      { invalidateCache: [ROOTPATH] },
    );
  }

  reopenMySeason(leagueSlug: string, tournamentSlug: string) {
    return this.apiService.delete(
      `${ROOTPATH}/${leagueSlug}/tournaments/${tournamentSlug}/my-team/completed`,
      { invalidateCache: [ROOTPATH] },
    );
  }

  getRules(): Observable<League.RuleSection[]> {
    return this.apiService.get<League.RuleSection[]>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/rules`,
    );
  }

  getRulesPage(): Observable<RulesPage> {
    return this.apiService
      .get<RulesPage>(
        `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/rules/page`,
      )
      .pipe(
        map((page) => ({
          ...page,
          sections: page.sections.map((section) => ({
            ...section,
            body: section.body.replace(/\t/g, '  '),
          })),
        })),
      );
  }

  saveRules({
    sections,
    shown,
  }: RulesContent): Observable<{ message: string }> {
    return this.apiService.put<{ message: string }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/rules`,
      { ruleSections: sections, shown },
    );
  }

  getPoolDetails(poolSlug?: string) {
    return this.apiService.get<{
      leagueName: string;
      poolName: string;
      teamOrder: string[];
      useRandomSeeding: boolean;
      orderDrawnAt?: string | null;
      orderRevealAt?: string | null;
      autoStart?: { at: string; wait: string | null } | null;
      channelId?: string;
      rounds: number;
      roundSeats: number[][];
      minDraftCount: number;
      tierRequirements: {
        tierId: string;
        tierName: string;
        required: number;
      }[];
      points: number;
      enforceBudget?: boolean;
      enforceTierLimits?: boolean;
      teams: League.LeagueTeam[];
      orderProgression: 'snake' | 'linear' | 'thuemorse';
      sequentialTurns: boolean;
      picksVisibleTo: League.PicksVisibleTo;
      allowDuplicates: boolean;
      picksBlind: boolean;
      canSeeAllPicks: boolean;
      allowRemovals: boolean;
      status: 'PRE_DRAFT' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';
      noTimer: boolean;
      timerLength?: number;
      pauseMode?: League.PauseMode;
      clockMode?: League.ClockMode;
      turnLimit?: number | null;
      skipTime: Date;
      currentPick: {
        round: number;
        position: number;
        skipTime?: Date;
        turnLength?: number;
        pauses?: League.ClockInterval[];
      };
      canDraft: string[];
      canDraftCounts: Record<string, number>;
      stuckTeams?: League.StuckTeam[];
      logo: string;
    }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/pools/${poolSlug ?? this.poolSlug()}`,
    );
  }

  getTrades() {
    const teamSlug = this.teamSlug();
    return this.apiService.get<{
      rounds: {
        name: string;
        trades: TradeLog[];
      }[];
      currentRoundIndex: number;
      settings?: League.TradeSettings;
      tradePoints: {
        limit: number | null;
        byTeam: { teamId: string; teamName: string; spent: number }[];
      };
    }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/trades`,
      {
        params: {
          ...(teamSlug ? { teamSlug } : undefined),
        },
      },
    );
  }

  sendTrade(tradeData: TradeData) {
    return this.apiService.post<{
      message: string;
      status: TradeStatus;
      awaitingTeamId?: string | null;
    }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/trades`,
      tradeData,
    );
  }

  updateTrade(
    tradeId: string,
    patch: { status?: 'APPROVED' | 'REJECTED'; activeRound?: number },
  ) {
    return this.apiService.patch<{
      message: string;
      status: TradeStatus;
      activeRound: number;
    }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/trades/${tradeId}`,
      patch,
    );
  }

  answerTrade(tradeId: string, answer: 'accept' | 'decline') {
    return this.apiService.post<{ message: string; status: TradeStatus }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/trades/${tradeId}/${answer}`,
      {},
    );
  }

  withdrawTrade(tradeId: string) {
    return this.apiService.delete<{ message: string }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/trades/${tradeId}`,
    );
  }

  getSchedule(params?: { round?: string }) {
    const teamSlug = this.teamSlug();
    return this.apiService.get<{
      rounds: League.ScheduleRound[];
      currentRoundIndex: number;
      weekCount?: number;
    }>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/schedule`,
      {
        params: {
          ...(params?.round ? { round: params.round } : undefined),
          ...(teamSlug ? { teamSlug } : undefined),
        },
      },
    );
  }

  draftPokemon(
    teamId: string,
    payload: {
      add?: { pokemonId: string; addons?: string[] }[];
      remove?: string[];
      picks?: { pokemonId: string; addons?: string[] }[][];
    },
  ) {
    return this.apiService.post<
      ReturnType<
        LeagueZoneService['getPoolDetails']
      > extends import('rxjs').Observable<infer T>
        ? T
        : never
    >(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/pools/${this.poolSlug()}/teams/${teamId}/draft`,
      payload,
    );
  }

  getTeamsByPool(): Observable<{
    pools: {
      poolSlug: string | null;
      name: string;
      allowDuplicates: boolean;
      teams: League.LeagueTeam[];
    }[];
  }> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams/by-pool`,
    );
  }

  listStages(): Observable<League.StageSummary[]> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/stages`,
    );
  }

  signUp(signupData: object, invite?: string) {
    const query = invite ? `?invite=${encodeURIComponent(invite)}` : '';
    return this.apiService.post<League.SignUpResult>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/signup${query}`,
      signupData,
    );
  }

  getCoachData(options?: {
    suppressStatuses?: number[];
    leagueSlug?: string;
    tournamentSlug?: string;
  }): Observable<League.CoachProfile> {
    const leagueSlug = options?.leagueSlug ?? this.leagueSlug();
    const tournamentSlug = options?.tournamentSlug ?? this.tournamentSlug();
    return this.apiService.get(
      `${ROOTPATH}/${leagueSlug}/tournaments/${tournamentSlug}/signup`,
      {
        errorHandlingOptions: { suppressStatuses: options?.suppressStatuses },
      },
    );
  }

  withdrawSignUp(): Observable<{ message: string }> {
    const path = `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/signup`;
    return this.apiService.delete(path, { invalidateCache: [path] });
  }

  rejoinTournament(): Observable<{ message: string; status: string }> {
    const base = `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/signup`;
    return this.apiService.post(`${base}/rejoin`, {}, { invalidateCache: [base] });
  }

  leaveTournament(reason: string): Observable<{ message: string }> {
    const base = `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}`;
    return this.apiService.post(
      `${base}/my-team/leave`,
      { reason },
      { invalidateCache: [`${base}/signup`, `${base}/teams`] },
    );
  }

  getDraftOverview(): Observable<{ pools: League.PoolOverview[] }> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/draft-overview`,
    );
  }

  getLeagueInfo(options?: {
    suppressStatuses?: number[];
  }): Observable<League.LeagueInfo> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/info`,
      {
        errorHandlingOptions: { suppressStatuses: options?.suppressStatuses },
      },
    );
  }

  claimTournamentAccess(
    leagueSlug: string,
    tournamentSlug: string,
    token: string,
  ): Observable<{ leagueSlug: string; tournamentSlug: string }> {
    const base = `${ROOTPATH}/${leagueSlug}/tournaments/${tournamentSlug}`;
    return this.apiService
      .post<{ leagueSlug: string; tournamentSlug: string }>(
        `${base}/access`,
        { token },
        { invalidateCache: [base] },
      )
      .pipe(tap(() => this.eventStream.reconnect()));
  }

  getLeague(leagueSlug = this.leagueSlug()): Observable<League.LeagueSummary> {
    return this.apiService.get(`${ROOTPATH}/${leagueSlug}`);
  }

  getHallOfFame(leagueSlug = this.leagueSlug()): Observable<League.HallOfFame> {
    return this.apiService.get(`${ROOTPATH}/${leagueSlug}/hall-of-fame`);
  }

  getFinalPlacements(
    tournamentSlug = this.tournamentSlug(),
  ): Observable<League.FinalPlacement[] | null> {
    return this.getHallOfFame().pipe(
      map(
        (hall) =>
          hall.seasons.find(
            (season) => season.tournamentSlug === tournamentSlug,
          )?.places ?? null,
      ),
    );
  }

  getLeagueCapabilities(): Observable<League.LeagueCapabilities> {
    return this.apiService.get(`${ROOTPATH}/capabilities`);
  }

  getDirectory(): Observable<{ leagues: League.DirectoryLeague[] }> {
    return this.apiService.get(`${ROOTPATH}/directory`);
  }

  getOwnedLeagues(): Observable<League.OwnedLeagues> {
    return this.apiService.get(`${ROOTPATH}/owned`);
  }

  createLeague(
    payload: League.CreateLeaguePayload,
  ): Observable<{ leagueSlug: string }> {
    return this.apiService.post(ROOTPATH, payload);
  }

  updateLeague(
    leagueSlug: string,
    payload: League.UpdateLeaguePayload,
  ): Observable<{ message: string }> {
    return this.apiService.patch([ROOTPATH, leagueSlug], payload);
  }

  deleteLeague(leagueSlug: string): Observable<{ message: string }> {
    return this.apiService.delete([ROOTPATH, leagueSlug]);
  }

  deleteTournament(
    leagueSlug: string,
    tournamentSlug: string,
  ): Observable<{ message: string }> {
    return this.apiService.delete([
      ROOTPATH,
      leagueSlug,
      'tournaments',
      tournamentSlug,
    ]);
  }

  createTournament(
    leagueSlug: string,
    payload: League.CreateTournamentPayload,
  ): Observable<{ tournamentSlug: string }> {
    return this.apiService.post([ROOTPATH, leagueSlug, 'tournaments'], payload);
  }

  getSignUps(): Observable<{
    signups: League.LeagueSignUp[];
    pools: { name: string; poolSlug: string }[];
  }> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/coaches`,
    );
  }

  getSignUpsDiscord(): Observable<{
    members: { applicationId: string; hasRole: boolean }[] | null;
  }> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/coaches/discord`,
    );
  }

  getLeagueOrganizers(leagueSlug: string): Observable<League.LeagueOrganizers> {
    return this.apiService.get([ROOTPATH, leagueSlug, 'organizers']);
  }

  createOrganizerInvite(
    leagueSlug: string,
  ): Observable<League.CreatedOrganizerInvite> {
    return this.apiService.post(
      [ROOTPATH, leagueSlug, 'organizers', 'invites'],
      {},
    );
  }

  revokeOrganizerInvite(
    leagueSlug: string,
    inviteId: string,
  ): Observable<League.LeagueOrganizers> {
    return this.apiService.delete([
      ROOTPATH,
      leagueSlug,
      'organizers',
      'invites',
      inviteId,
    ]);
  }

  removeOrganizer(
    leagueSlug: string,
    organizerSub: string,
  ): Observable<League.LeagueOrganizers | { left: true }> {
    return this.apiService.delete([
      ROOTPATH,
      leagueSlug,
      'organizers',
      encodeURIComponent(organizerSub),
    ]);
  }

  transferLeagueOwnership(
    leagueSlug: string,
    organizerSub: string,
  ): Observable<League.LeagueOrganizers> {
    return this.apiService.post(
      [
        ROOTPATH,
        leagueSlug,
        'organizers',
        encodeURIComponent(organizerSub),
        'make-owner',
      ],
      {},
    );
  }

  previewOrganizerInvite(
    leagueSlug: string,
    token: string,
  ): Observable<League.OrganizerInvitePreview> {
    return this.apiService.post(
      [ROOTPATH, leagueSlug, 'organizer-invites', 'preview'],
      { token },
    );
  }

  acceptOrganizerInvite(
    leagueSlug: string,
    token: string,
  ): Observable<{ leagueSlug: string }> {
    return this.apiService.post(
      [ROOTPATH, leagueSlug, 'organizer-invites', 'accept'],
      { token },
    );
  }

  removeParticipant(coachId: string): Observable<{ message: string }> {
    return this.apiService.delete(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/coaches/${coachId}`,
      {
        invalidateCache: [
          `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/coaches`,
        ],
      },
    );
  }

  decideApplication(
    applicationId: string,
    decision: {
      status: League.SignUpStatus;
      teamName?: string;
      poolSlug?: string;
    },
  ): Observable<unknown> {
    return this.apiService.patch(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/applications/${applicationId}`,
      decision,
    );
  }

  seatAtRandom(
    applicationIds: readonly string[],
    poolSlugs: readonly string[],
  ): Observable<{ seated: { applicationId: string; poolSlug: string }[] }> {
    return this.apiService.post(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/applications/seat-at-random`,
      { applicationIds, poolSlugs },
    );
  }

  replaceCoach(
    teamSlug: string,
    body: { applicationId: string; teamName?: string; reason?: string },
  ): Observable<unknown> {
    return this.apiService.post(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams/${teamSlug}/replace-coach`,
      body,
    );
  }

  rotateSignUpToken(): Observable<{
    signUpToken: string;
    signUpTokenRotatedAt: string;
  }> {
    return this.apiService.post(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/signup-token/rotate`,
      {},
    );
  }

  updateSignUps(
    signups: {
      teamSlug: string;
      pool?: string;
      status?: League.SignUpStatus;
      reason?: string;
    }[],
  ): Observable<{ message: string }> {
    return this.apiService.patch(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams`,
      {
        assignments: signups.map((s) => ({
          teamSlug: s.teamSlug,
          poolSlug: s.pool || undefined,
          status: s.status,
          reason: s.reason,
        })),
      },
    );
  }

  getTournamentBracket(): Observable<TournamentBracket> {
    return this.apiService.get<TournamentBracket>(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/bracket`,
    );
  }

  getTournamentTeams(): Observable<{
    teams: {
      id: string;
      teamName: string;
      coachName: string;
      logo?: string;
      pickCount: number;
      status: League.SignUpStatus;
      pool: { poolSlug: string; name: string } | null;
      roster: { id: string; name: string; cost?: number; tier?: string }[];
    }[];
  }> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams`,
    );
  }

  getStandings(): Observable<League.StandingsResponse> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/standings`,
    );
  }

  getTeam(teamSlug?: string): Observable<League.LeagueTeam> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams/${teamSlug ?? this.teamSlug()}`,
    );
  }

  getTeamAchievements(teamSlug?: string): Observable<League.TeamAchievements> {
    return this.apiService.get(
      `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams/${teamSlug ?? this.teamSlug()}/achievements`,
    );
  }

  updateTeam(
    teamSlug: string,
    changes: TeamIdentityPayload | { teamName?: string; logo?: string },
  ) {
    return this.apiService.patch<TeamNaming>(this.teamPath(teamSlug), changes, {
      invalidateCache: [
        this.teamPath(teamSlug),
        `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/signup`,
      ],
    });
  }

  unlockTeamName(teamSlug: string) {
    return this.apiService.delete<TeamNaming>(
      `${this.teamPath(teamSlug)}/name-lock`,
      { invalidateCache: [this.teamPath(teamSlug)] },
    );
  }

  updateCoachProfile(
    coachId: string,
    changes: {
      name?: string;
      gameName?: string;
      timezone?: string;
    },
  ) {
    return this.apiService.patch<{ message: string; name: string }>(
      this.coachPath(coachId),
      changes,
      {
        invalidateCache: [
          `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/signup`,
        ],
      },
    );
  }

  private coachPath(coachId: string): string {
    return `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/coaches/${coachId}`;
  }

  private matchupPath(matchupSlug: string): string {
    return `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/matchups/${matchupSlug}`;
  }

  getMatchupDetail(matchupSlug: string): Observable<MatchupDetail> {
    return this.apiService.get<MatchupDetail>(this.matchupPath(matchupSlug));
  }

  submitMatchupReport(
    matchupSlug: string,
    payload: MatchupReportPayload,
  ): Observable<{ message: string; status: 'pending' | 'approved' }> {
    return this.apiService.post(
      `${this.matchupPath(matchupSlug)}/report`,
      payload,
      { invalidateCache: [this.matchupPath(matchupSlug)] },
    );
  }

  setMatchupSchedule(
    matchupSlug: string,
    scheduledDate: string | null,
  ): Observable<{ message: string; scheduledDate: string | null }> {
    return this.apiService.post(
      `${this.matchupPath(matchupSlug)}/schedule`,
      { scheduledDate },
      { invalidateCache: [this.matchupPath(matchupSlug)] },
    );
  }

  reviewMatchupReport(
    matchupSlug: string,
    decision: 'approve' | 'reject',
    seen?: { submittedAt: string; dispute?: League.ReportDispute | null },
  ): Observable<{ message: string; status: string }> {
    return this.apiService.post(
      `${this.matchupPath(matchupSlug)}/report/${decision}`,
      seen ? { submittedAt: seen.submittedAt, disputed: !!seen.dispute } : {},
      { invalidateCache: [this.matchupPath(matchupSlug)] },
    );
  }

  disputeMatchupReport(
    matchupSlug: string,
    submittedAt: string,
    reason: string,
  ): Observable<{ message: string; status: string }> {
    return this.apiService.post(
      `${this.matchupPath(matchupSlug)}/report/dispute`,
      { submittedAt, reason },
      { invalidateCache: [this.matchupPath(matchupSlug)] },
    );
  }

  private chatPath(): string {
    return `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/chat`;
  }

  getChatMessages(channel: ChatChannel, target?: string): Observable<ChatRoom> {
    return this.apiService.get<ChatRoom>(`${this.chatPath()}/${channel}`, {
      params: target ? { target } : {},
    });
  }

  sendChatMessage(
    channel: ChatChannel,
    text: string,
    target?: string,
  ): Observable<{ message: ChatMessage }> {
    return this.apiService.post<{ message: ChatMessage }>(
      `${this.chatPath()}/${channel}`,
      { text, ...(target ? { target } : {}) },
      { invalidateCache: [`${this.chatPath()}/${channel}`] },
    );
  }

  deleteChatMessage(messageId: string): Observable<{ message: string }> {
    return this.apiService.delete<{ message: string }>(
      `${this.chatPath()}/messages/${messageId}`,
      { invalidateCache: [this.chatPath()] },
    );
  }

  reportChatMessage(
    messageId: string,
    reason: string,
  ): Observable<{ id: string; status: 'open'; createdAt: string }> {
    return this.apiService.post(
      `${this.chatPath()}/messages/${messageId}/report`,
      { reason },
    );
  }

  getChatReports(): Observable<{ reports: ChatReport[] }> {
    return this.apiService.get<{ reports: ChatReport[] }>(
      `${this.chatPath()}/reports`,
    );
  }

  resolveChatReport(
    reportId: string,
    action: ChatReportResolution,
  ): Observable<{ resolved: true; action: ChatReportResolution }> {
    return this.apiService.post(
      `${this.chatPath()}/reports/${reportId}/resolve`,
      { action },
    );
  }

  private teamPath(teamSlug: string): string {
    return `${ROOTPATH}/${this.leagueSlug()}/tournaments/${this.tournamentSlug()}/teams/${teamSlug}`;
  }

  getLeagueUploadPresignedUrl(
    filename: string,
    contentType: string,
  ): Observable<PresignedUpload> {
    return this.uploadService.getPresignedUploadUrl(
      filename,
      contentType,
      'team-logos',
    );
  }
}
