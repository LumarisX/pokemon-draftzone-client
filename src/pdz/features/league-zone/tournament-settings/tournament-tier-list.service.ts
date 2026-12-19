import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import {
  TierListChange,
  TierListLegality,
} from '@pdz/features/tier-lists/tier-list.model';
import { LeagueZoneService } from '../league-zone.service';
import { AffectedPick } from '../tournament-log/tournament-log.service';

export type RequirementPlan = {
  tierName: string;
  required: number;
  max?: number;
  kept: boolean;
};

export type SwapPreview = {
  incoming: {
    slug: string;
    name: string;
    version: number;
    authorName: string | null;
    format: string;
    ruleset: string;
    tierCount: number;
  };
  current: { slug: string; name: string; version: number } | null;
  canShareEditing: boolean;
  changes: TierListChange[];
  legality: TierListLegality;
  requirements: RequirementPlan[];
  draftStarted: boolean;
  affectedPicks: AffectedPick[];
};

export type UsedTierList = { slug: string; name: string; version: number };

@Injectable({ providedIn: 'root' })
export class TournamentTierListService {
  private readonly api = inject(ApiService);
  private readonly league = inject(LeagueZoneService);

  private path(...rest: string[]): string {
    return [
      'leagues',
      this.league.leagueSlug(),
      'tournaments',
      this.league.tournamentSlug(),
      'tier-list',
      ...rest,
    ].join('/');
  }

  preview(from: string, version?: number) {
    return this.api.get<SwapPreview>(this.path('preview'), {
      params: { from, ...(version !== undefined && { version }) },
    });
  }

  attach(body: {
    tierListSlug?: string;
    version?: number;
    organizersCanEdit?: boolean;
    blank?: { name: string; format: string; ruleset: string };
    reason?: string;
    unlocked?: boolean;
  }) {
    return this.api.post<
      UsedTierList & { message: string; requirements: RequirementPlan[] }
    >(this.path('attach'), body);
  }

  copy(version?: number) {
    return this.api.post<UsedTierList>(this.path('copy'), {
      ...(version !== undefined && { version }),
    });
  }
}
