import { DEFAULT_TEAM_LOGO } from '@pdz/shared/images/team-logo/team-logo.component';

const BUCKETPATH = 'pokemondraftzone-public.s3.us-east-2.amazonaws.com';

export function getLogoUrl(logoId: string | undefined) {
  if (!logoId) return DEFAULT_TEAM_LOGO;
  return `https://${BUCKETPATH}/${logoId}`;
}

export function getTeamLogoSrc(logoId: string | null | undefined) {
  if (!logoId) return undefined;
  if (/^https?:\/\//i.test(logoId)) return logoId;
  return `https://${BUCKETPATH}/${logoId}`;
}

export function getLeagueLogoUrl(logoId: string | undefined): string | undefined {
  if (!logoId) return undefined;
  if (/^https?:\/\//i.test(logoId)) return logoId;
  if (logoId.includes('/')) return `https://${BUCKETPATH}/${logoId}`;
  return `https://${BUCKETPATH}/league-uploads/${logoId}`;
}

export const SIGN_UP_LIMITS = {
  name: 64,
  gameName: 32,
  teamName: 64,
  answer: 2000,
} as const;

export const ORGANIZER_NAME_MIN = 3;
export const ORGANIZER_NAME_MAX = 24;
const ORGANIZER_NAME_PATTERN = /^[\p{L}\p{N}](?:[^\p{C}]*[\p{L}\p{N}])?$/u;

export function isValidOrganizerName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed.length >= ORGANIZER_NAME_MIN &&
    trimmed.length <= ORGANIZER_NAME_MAX &&
    ORGANIZER_NAME_PATTERN.test(trimmed)
  );
}

export function isValidNickname(name: string): boolean {
  return name.trim() === '' || isValidOrganizerName(name);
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
