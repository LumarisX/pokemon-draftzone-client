import { formatDate } from '@angular/common';
import { LEAGUE_ZONE_MANAGE_PATH } from '@pdz/core/route-paths';
import { League } from './league.interface';

type DateLike = string | Date | null | undefined;

export type TournamentStatusFacts = {
  status: League.DirectoryStatus;
  signUpDeadline?: DateLike;
  draftStart?: DateLike;
};

export type TournamentViewerFacts = {
  status: League.DirectoryStatus;
  teamSlug: string | null;
  applied: boolean;
};

export type TournamentLinks = {
  teamLink: unknown[] | null;
  manageLink: unknown[] | null;
  signUpLink: unknown[] | null;
  applied: boolean;
};

export function tournamentStatusText(
  tournament: TournamentStatusFacts,
  locale: string,
  now: number = Date.now(),
): string {
  const day = (value: string | Date) => formatDate(value, 'MMM d', locale);
  switch (tournament.status) {
    case 'signups':
      return tournament.signUpDeadline
        ? `Sign-ups close ${day(tournament.signUpDeadline)}`
        : 'Sign-ups open';
    case 'drafting':
      return 'Drafting';
    case 'season':
      return 'In season';
    case 'upcoming':
      return tournament.draftStart &&
        new Date(tournament.draftStart).getTime() > now
        ? `Draft starts ${day(tournament.draftStart)}`
        : 'Sign-ups closed';
    case 'between':
      return 'No active tournament';
  }
}

export function tournamentLinks(
  base: readonly unknown[],
  tournament: TournamentViewerFacts,
  role: League.LeagueRole | null,
): TournamentLinks {
  const signingUp = tournament.status === 'signups';
  return {
    teamLink: tournament.teamSlug
      ? [...base, 'teams', tournament.teamSlug]
      : null,
    manageLink: role ? [...base, LEAGUE_ZONE_MANAGE_PATH] : null,
    signUpLink:
      signingUp && !tournament.teamSlug && !tournament.applied
        ? [...base, 'sign-up']
        : null,
    applied: signingUp && tournament.applied,
  };
}
