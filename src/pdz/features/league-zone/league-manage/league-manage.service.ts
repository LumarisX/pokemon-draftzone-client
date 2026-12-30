import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  TournamentBracket,
  UpdateTournamentBracketPayload,
  UpdateTournamentBracketResult,
} from '@pdz/features/league-zone/schedule/tournament-bracket.model';
import { League, TradeLog } from '@pdz/features/league-zone/league.interface';
import { ApiService } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '../league-zone.service';
import { PoolRulesPayload } from '../tournament-settings/pool-rules';

export type DiscordSettingsResponse = {
  guildId?: string;
  guildName?: string;
  linkedAt?: string;
  coachRoleId?: string;
  autoGrantCoachRole?: boolean;
  signUpChannelId?: string;
  resultsChannelId?: string;
  tradesChannelId?: string;
  roundsChannelId?: string;
};

export type DiscordPostChannel =
  'signUpChannelId' | 'resultsChannelId' | 'tradesChannelId' | 'roundsChannelId';

export type DiscordChannelOption = {
  id: string;
  name: string;
  category: string | null;
  canPost: boolean;
};

export type DiscordRoleOption = {
  id: string;
  name: string;
  blocked: 'position' | 'permissions' | null;
};

export type DiscordTargets = {
  channels: DiscordChannelOption[];
  roles: DiscordRoleOption[];
};

export type PoolRulesChange = {
  shared: PoolRulesPayload;
  pools: {
    poolSlug: string;
    name?: string;
    orderRevealAt?: string | null;
    rules?: PoolRulesPayload;
  }[];
};

export type PoolDetails =
  ReturnType<LeagueZoneService['getPoolDetails']> extends Observable<infer T>
    ? T
    : never;

@Injectable({
  providedIn: 'root',
})
export class LeagueManageService {
  private apiService = inject(ApiService);
  leagueZoneService = inject(LeagueZoneService);

  setMatchupAdvancement(
    matchupSlug: string,
    advances: 'side1' | 'side2' | 'none' | null,
    reason?: string,
  ) {
    return this.apiService.post<{
      message: string;
      advances: 'side1' | 'side2' | 'none' | null;
    }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/matchups/${matchupSlug}/advancement`,
      { advances, ...(reason ? { reason } : {}) },
    );
  }

  setMatchupDeadline(
    matchupSlug: string,
    deadline: string | null,
    reason?: string,
  ) {
    return this.apiService.post<{ message: string; deadline: string | null }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/matchups/${matchupSlug}/deadline`,
      { deadline, ...(reason ? { reason } : {}) },
    );
  }

  setRoundPick(
    teamId: string,
    round: number,
    pick: { pokemonId: string; addons?: string[]; reason?: string },
  ) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/teams/${teamId}/draft/rounds/${round}`,
      pick,
    );
  }

  clearPick(teamId: string, pokemonId: string, reason?: string) {
    const query = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return this.apiService.delete<PoolDetails>(
      `${this.poolPath()}/teams/${teamId}/draft/${pokemonId}${query}`,
    );
  }

  setSkipCount(teamId: string, skipCount: number) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/teams/${teamId}/skips`,
      { skipCount },
    );
  }

  setBank(teamId: string, bankSeconds: number, reason?: string) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/teams/${teamId}/bank`,
      { bankSeconds, ...(reason ? { reason } : {}) },
    );
  }

  setTimeLeft(seconds: number, reason?: string) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/clock/time-left`,
      { seconds, ...(reason ? { reason } : {}) },
    );
  }

  setClockTimezone(teamId: string, timezone: string) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/teams/${teamId}/clock-timezone`,
      { timezone },
    );
  }

  setCurrentPick(round: number, position: number) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/current-pick`,
      { round, position },
    );
  }

  setDraftOrder(payload: { useRandomSeeding: boolean; order?: string[] }) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/order`,
      payload,
    );
  }

  drawDraftOrder() {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath()}/order/draw`,
      {},
    );
  }

  setDraftOrderFor(
    poolSlug: string,
    payload: { useRandomSeeding: boolean; order?: string[] },
  ) {
    return this.apiService.post<PoolDetails>(
      `${this.poolPath(poolSlug)}/order`,
      payload,
    );
  }

  createPool(payload: {
    name: string;
    draftStart?: string;
    draftEnd?: string;
  }) {
    return this.apiService.post<{ poolSlug: string; name: string }>(
      this.poolsPath(),
      payload,
    );
  }

  deletePool(poolSlug: string) {
    return this.apiService.delete<{ message: string; unassigned: number }>(
      `${this.poolsPath()}/${poolSlug}`,
    );
  }

  private poolsPath(): string {
    return `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/pools`;
  }

  updateCoachDetails(
    coachId: string,
    payload: {
      name?: string;
      gameName?: string;
      timezone?: string;
    },
  ) {
    return this.apiService.patch<{ message: string; name: string }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/coaches/${coachId}`,
      payload,
    );
  }

  updatePoolRules(change: PoolRulesChange & { reason?: string }) {
    return this.apiService.patch<{ message: string }>(this.poolsPath(), change);
  }

  sendTestMessage(poolSlug?: string) {
    return this.apiService.post<{ delivered: boolean }>(
      `${this.poolPath(poolSlug)}/settings/test-message`,
      '',
    );
  }

  private poolPath(poolSlug?: string): string {
    return `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/pools/${poolSlug ?? this.leagueZoneService.poolSlug()}`;
  }

  canManage(leagueSlug: string, tournamentSlug: string) {
    return this.apiService.get<string[]>(
      `leagues/${leagueSlug}/tournaments/${tournamentSlug}/roles`,
    );
  }

  setDraftState(state: string) {
    return this.apiService.post(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/pools/${this.leagueZoneService.poolSlug()}/state`,
      { state },
    );
  }

  setNoTimer(noTimer: boolean) {
    return this.apiService.post(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/pools/${this.leagueZoneService.poolSlug()}/timer`,
      { noTimer },
    );
  }

  skipCurrentPick() {
    return this.apiService.post(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/pools/${this.leagueZoneService.poolSlug()}/skip`,
      '',
    );
  }

  getTrades() {
    return this.apiService.get<{
      rounds: {
        name: string;
        trades: TradeLog[];
      }[];
    }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/trades`,
    );
  }

  getSchedule() {
    return this.apiService.get<{
      rounds: League.ScheduleRound[];
      currentRoundIndex: number;
    }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/schedule`,
    );
  }

  startDiscordServerLink(): Observable<{ url: string }> {
    return this.apiService.post<{ url: string }>(
      `${this.discordPath()}/server-link`,
      {},
    );
  }

  getDiscordTargets(): Observable<DiscordTargets> {
    return this.apiService.get<DiscordTargets>(`${this.discordPath()}/targets`);
  }

  sendDiscordTestMessage(
    channel: DiscordPostChannel,
  ): Observable<{ delivered: boolean }> {
    return this.apiService.post<{ delivered: boolean }>(
      `${this.discordPath()}/test-message`,
      { channel },
    );
  }

  postRoundAgain(): Observable<{ delivered: boolean }> {
    return this.apiService.post<{ delivered: boolean }>(
      `${this.discordPath()}/round-post`,
      {},
    );
  }

  unlinkDiscord(): Observable<{ message: string }> {
    return this.apiService.delete<{ message: string }>(
      `${this.discordPath()}/link`,
    );
  }

  private discordPath(): string {
    return `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/discord`;
  }

  getFinalResults(): Observable<League.FinalResults> {
    return this.apiService.get(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/final-results`,
    );
  }

  getTournamentSettings() {
    return this.apiService.get<{
      name: string;
      description?: string;
      format: string | null;
      ruleset: string | null;
      signUpDeadline: string;
      draftStart?: string;
      draftEnd?: string;
      seasonStart?: string;
      seasonEnd?: string;
      logo?: string;
      discord?: string;
      platforms?: string[];
      discordSettings?: DiscordSettingsResponse;
      forfeit: { gameDiff: number; pokemonDiff: number };
      diffMode: 'pokemon' | 'game';
      standingsRules?: League.StandingsRules;
      standingsRulesCustomized?: boolean;
      tierListId: string;
      draftCount: { min: number; max: number };
      pointTotal?: number;
      enforceBudget?: boolean;
      enforceTierLimits?: boolean;
      maxTeams?: number;
      signUpAccess?: 'open' | 'invite' | 'closed';
      visibility?: 'public' | 'private';
      advertised?: boolean;
      requireDiscord?: boolean;
      signUpToken?: string;
      signUpQuestions?: {
        id: string;
        label: string;
        help?: string;
        type: 'short' | 'long' | 'choice' | 'multi' | 'boolean';
        options?: string[];
        required: boolean;
        maxLength?: number;
        dependsOn?: { questionId: string; equals: string };
        archived?: boolean;
      }[];
      tradePointLimit?: number;
      tierRequirements: { tierId: string; required: number; max?: number }[];
      prizeSplit?: { place: number; percent: number }[];
      matchSettings?: Partial<League.MatchSettings>;
      tradeSettings?: League.TradeSettings;
      autoStart?: League.AutoStart;
      draftClock?: League.DraftClock;
      poolRules?: PoolRulesPayload;
      phase: League.TournamentLifecyclePhase;
      completed?: boolean;
      deletion?: League.Deletion;
    }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/settings`,
    );
  }

  updateTournamentSettings(settings: {
    name?: string;
    description?: string;
    tierListId?: string;
    signUpDeadline?: Date;
    draftStart?: Date;
    draftEnd?: Date;
    seasonStart?: Date;
    seasonEnd?: Date;
    discord?: string;
    logo?: string | null;
    platforms?: string[];
    discordSettings?: {
      coachRoleId?: string;
      autoGrantCoachRole?: boolean;
      signUpChannelId?: string;
      resultsChannelId?: string | null;
      tradesChannelId?: string | null;
      roundsChannelId?: string | null;
    };
    forfeit?: { gameDiff: number; pokemonDiff: number };
    diffMode?: 'pokemon' | 'game';
    standingsRules?: Partial<League.StandingsRules>;
    draftCount?: { min: number; max: number };
    pointTotal?: number | null;
    enforceBudget?: boolean;
    enforceTierLimits?: boolean;
    maxTeams?: number | null;
    signUpAccess?: 'open' | 'invite' | 'closed';
    visibility?: 'public' | 'private';
    advertised?: boolean;
    requireDiscord?: boolean;
    signUpQuestions?: {
      id: string;
      label: string;
      help?: string;
      type: 'short' | 'long' | 'choice' | 'multi' | 'boolean';
      options?: string[];
      required: boolean;
      maxLength?: number;
      dependsOn?: { questionId: string; equals: string };
      archived?: boolean;
    }[];
    tradePointLimit?: number | null;
    tierRequirements?: { tierId: string; required: number; max?: number }[];
    prizeSplit?: { place: number; percent: number }[];
    matchSettings?: League.MatchSettings;
    tradeSettings?: League.TradeSettings;
    autoStart?: League.AutoStart;
    draftClock?: League.DraftClockChange;
    unlocked?: ('draft' | 'standings')[];
    reason?: string;
  }) {
    return this.apiService.patch<{ message: string }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/settings`,
      settings,
    );
  }

  transitionPhase(
    action: League.PhaseTransition,
    reason?: string,
    visibility?: 'public' | 'private',
  ) {
    return this.apiService.post<{ phase: League.TournamentLifecyclePhase }>(
      `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/phase`,
      {
        action,
        ...(reason ? { reason } : {}),
        ...(visibility ? { visibility } : {}),
      },
    );
  }

  private get tournamentBracketUrl(): string {
    return `leagues/${this.leagueZoneService.leagueSlug()}/tournaments/${this.leagueZoneService.tournamentSlug()}/bracket`;
  }

  getTournamentBracket() {
    return this.apiService.get<TournamentBracket>(this.tournamentBracketUrl);
  }

  updateTournamentBracket(payload: UpdateTournamentBracketPayload) {
    return this.apiService.patch<UpdateTournamentBracketResult>(
      this.tournamentBracketUrl,
      payload,
    );
  }

  confirmStageSeeds(
    stageId: string,
    seeds: { seed: number; teamId: string }[],
  ) {
    return this.apiService.patch<{ message: string }>(
      `${this.tournamentBracketUrl}/stages/${stageId}/seeds`,
      { seeds },
    );
  }

  drawStageSeeds(stageId: string) {
    return this.apiService.post<{ message: string }>(
      `${this.tournamentBracketUrl}/stages/${stageId}/draw`,
      {},
    );
  }

  setTournamentCurrentRound(currentRoundIndex: number) {
    return this.apiService.patch<{
      message: string;
      currentRoundIndex: number;
    }>(`${this.tournamentBracketUrl}/current-round`, { currentRoundIndex });
  }
}
