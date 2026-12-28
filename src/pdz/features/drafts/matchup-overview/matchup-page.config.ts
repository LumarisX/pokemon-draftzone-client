export type MatchupSource = 'draft' | 'league' | 'shared';

export interface MatchupPageConfig {
  source: MatchupSource;
  back: boolean;
  share: boolean;
  teambuilder: boolean;
  notes: boolean;
  manage?: boolean;
}

export const DRAFT_MATCHUP_PAGE: MatchupPageConfig = {
  source: 'draft',
  back: true,
  share: true,
  teambuilder: true,
  notes: true,
  manage: true,
};

export const LEAGUE_MATCHUP_PAGE: MatchupPageConfig = {
  source: 'league',
  back: true,
  share: true,
  teambuilder: true,
  notes: true,
};

export const SHARED_MATCHUP_PAGE: MatchupPageConfig = {
  source: 'shared',
  back: false,
  share: true,
  teambuilder: false,
  notes: false,
};
