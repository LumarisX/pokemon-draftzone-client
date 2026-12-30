import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { TierListChange } from '@pdz/features/tier-lists/tier-list.model';
import { LeagueZoneService } from '../league-zone.service';

export const LOG_REASON_MAX = 300;
export const LOG_REASON_LABEL = 'Reason (Optional)';
export const LOG_REASON_HINT = 'Anyone can read this in the Log.';

export type TournamentLogType =
  | 'tier-list.attached'
  | 'tier-list.swapped'
  | 'tier-list.updated'
  | 'tier-list.copied'
  | 'tier-list.edited'
  | 'tier-list.reverted'
  | 'settings.unlocked'
  | 'settings.changed'
  | 'signup.approved'
  | 'signup.waitlisted'
  | 'signup.denied'
  | 'signup.reopened'
  | 'signup.withdrawn'
  | 'signup.rejoin-requested'
  | 'team.left'
  | 'team.coach-replaced'
  | 'team.removed'
  | 'team.renamed'
  | 'teams.assigned'
  | 'roster.changed'
  | 'trade.approved'
  | 'pool.created'
  | 'pool.deleted'
  | 'pool.changed'
  | 'match.deadline'
  | 'match.result-changed'
  | 'match.advancement'
  | 'round.live'
  | 'schedule.changed'
  | 'stage.seeded'
  | 'tournament.phase';

export type SettingChange = {
  field: string;
  label: string;
  before?: unknown;
  after?: unknown;
};

export type AffectedPick = {
  team: string;
  pokemonId: string;
  name: string;
  from: number | null;
  to: number | null;
};

export type TournamentLogEntry = {
  seq: number;
  at: string;
  actorName: string | null;
  type: TournamentLogType;
  tags: string[];
  audience: LogAudience;
  summary: string;
  event?: string;
  target?: { kind: string; id?: string; name?: string };
  before?: unknown;
  after?: unknown;
  details?: {
    changes?: TierListChange[] | SettingChange[];
    affectedPicks?: AffectedPick[];
    requirementsCleared?: string[];
    requirementsKept?: string[];
    version?: number;
    source?: { slug: string; name: string };
  };
  reason?: string;
};

export type TournamentLogTag = {
  id: string;
  label: string;
  attention?: boolean;
};

export type TournamentLogPage = {
  entries: TournamentLogEntry[];
  next: number | null;
  tags: TournamentLogTag[];
  reader: LogAudience;
};

export type LogAudience = 'public' | 'coach' | 'organizer';

export type TournamentLogQuery = {
  tags?: string[];
  q?: string;
  before?: number;
};

@Injectable({ providedIn: 'root' })
export class TournamentLogService {
  private readonly api = inject(ApiService);
  private readonly league = inject(LeagueZoneService);

  list(options: TournamentLogQuery = {}) {
    const params: Record<string, string | number> = {};
    if (options.tags?.length) params['tags'] = options.tags.join(',');
    const q = options.q?.trim();
    if (q) params['q'] = q;
    if (options.before !== undefined) params['before'] = options.before;
    return this.api.get<TournamentLogPage>(
      `leagues/${this.league.leagueSlug()}/tournaments/${this.league.tournamentSlug()}/log`,
      { params },
    );
  }
}
