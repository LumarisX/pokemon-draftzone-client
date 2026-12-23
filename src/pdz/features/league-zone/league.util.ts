import { DEFAULT_TEAM_LOGO } from '@pdz/shared/images/team-logo/team-logo.component';

const BUCKETPATH = 'pokemondraftzone-public.s3.us-east-2.amazonaws.com';
const READY_URL = /^(https?:\/\/|\/assets\/)/i;

export function getLogoUrl(logoId: string | undefined) {
  return getTeamLogoSrc(logoId) ?? DEFAULT_TEAM_LOGO;
}

export function getTeamLogoSrc(logoId: string | null | undefined) {
  if (!logoId) return undefined;
  if (READY_URL.test(logoId)) return logoId;
  return `https://${BUCKETPATH}/${logoId}`;
}

export function getLeagueLogoUrl(logoId: string | undefined): string | undefined {
  if (!logoId) return undefined;
  if (READY_URL.test(logoId)) return logoId;
  if (logoId.includes('/')) return `https://${BUCKETPATH}/${logoId}`;
  return `https://${BUCKETPATH}/league-uploads/${logoId}`;
}

const DISCORD_INVITE =
  /^(?:(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/)?([\w-]+)\/?(?:[?#].*)?$/i;

export function discordInviteUrl(
  invite: string | null | undefined,
): string | null {
  const code = DISCORD_INVITE.exec(invite?.trim() ?? '')?.[1];
  return code ? `https://discord.gg/${code}` : null;
}

export const SIGN_UP_LIMITS = {
  name: 64,
  gameName: 32,
  teamName: 64,
  answer: 2000,
} as const;

export function formatTurnLength(seconds: number): string {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function formatCountdown(diffMs: number): string {
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
