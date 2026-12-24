import { League } from '@pdz/features/league-zone/league.interface';
import {
  formatCountdown,
  getTeamLogoSrc,
} from '@pdz/features/league-zone/league.util';

export type PoolClock = {
  name: string;
  logo?: string;
  yours: boolean;
  timer: string | null;
};

export const DRAFT_EVENTS = [
  'league.draft.added',
  'league.draft.updated',
  'league.draft.counter',
  'league.draft.status',
  'league.draft.completed',
  'league.draft.skip',
];

export function poolClock(
  pool: League.PoolOverview,
  now: number,
): PoolClock | null {
  const team = pool.onTheClock;
  if (!team) return null;
  let timer: string | null = null;
  if (pool.status === 'PAUSED') timer = 'Paused';
  else if (pool.stuckTeams?.some((entry) => entry.team.id === team.id))
    timer = 'Waiting on an organizer';
  else if (pool.noTimer) timer = 'No timer';
  else if (pool.skipTime) {
    const left = new Date(pool.skipTime).getTime() - now;
    timer = left > 0 ? formatCountdown(left) : 'Time up';
  }
  return {
    name: team.name,
    logo: getTeamLogoSrc(team.logo),
    yours: !!pool.yourTeam && pool.yourTeam.id === team.id,
    timer,
  };
}
