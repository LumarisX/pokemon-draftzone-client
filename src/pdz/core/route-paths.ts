export const DRAFT_OVERVIEW_PATH = 'drafts';
export const PLANNER_PATH = 'planner';
export const LEAGUE_ZONE_PATH = 'leagues';
export const FIND_PATH = 'find';
export const TOURNAMENTS_PATH = 'tournaments';
export const POOLS_PATH = 'pools';
export const DASHBOARD_PATH = 'dashboard';
export const PROFILE_PATH = 'profile';
export const EXTERNAL_TOURNAMENTS_PATH = 'external-tournaments';
export const TOOLS_PATH = 'tools';
export const DEBUG_PATH = 'debug';
export const LEAGUE_ZONE_MANAGE_PATH = 'manage';
export const ORGANIZER_INVITE_PATH = 'organizer-invite';
export const TOURNAMENT_ACCESS_PATH = 'access';
export const LEAGUE_ORGANIZERS_PATH = 'organizers';
export const LEAGUE_HALL_OF_FAME_PATH = 'hall-of-fame';
export const TOURNAMENT_FINAL_RESULTS_PATH = 'final-results';
export const TOURNAMENT_LOG_PATH = 'log';
export const POWER_RANKINGS_PATH = 'power-rankings';
export const STANDINGS_PATH = 'standings';
export const STANDINGS_POKEMON_PATH = 'pokemon';
export const EXTERNAL_LINK_PATH = 'external';
export const SHARED_MATCHUP_PATH = 'matchup';
export const STATISTICS_PATH = 'statistics';
export const TIER_LIST_PATH = 'tier-lists';
export const LEAGUE_ADS_PATH = 'league-list';
export const ADMIN_PATH = 'admin';
export const ABOUT_PATH = 'about';
export const SUPPORT_PATH = 'support';
export const SETTINGS_PATH = 'settings';
export const DISCORD_CALLBACK_PATH = 'discord';
export const PRIVACY_PATH = 'privacy';
export const TERMS_PATH = 'terms';
export const AI_POLICY_PATH = 'ai-policy';
export const DELETION_PATH = 'deletion';

export function profileLink(profileId: string): string[] {
  return ['/', PROFILE_PATH, profileId];
}
