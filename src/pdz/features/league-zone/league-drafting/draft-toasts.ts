import { formatCountdown } from '@pdz/features/league-zone/league.util';

export const ROSTER_RESET_TOAST =
  'Your roster changed, so your unsaved picks were reset.';
export const SAVE_FAILED_TOAST = 'Could not save your picks.';
export const CATCH_UP_FAILED_TOAST =
  'Could not catch up on the draft after reconnecting.';

export function halfwayToast(msLeft: number): string {
  return `You're halfway through your pick timer, ${formatCountdown(msLeft)} left.`;
}

export type OrganizerChange = {
  teamName: string;
  round?: number;
  pokemon?: { name: string };
  previous?: { name: string };
  picksHidden?: boolean;
};

export function organizerChangeToast(change: OrganizerChange): string {
  const slot =
    change.round === undefined
      ? `${change.teamName}'s roster`
      : `${change.teamName}'s round ${change.round + 1} pick`;
  if (change.picksHidden) return `An organizer changed ${slot}.`;
  if (change.pokemon && change.previous)
    return `An organizer changed ${slot} from ${change.previous.name} to ${change.pokemon.name}.`;
  if (change.pokemon)
    return `An organizer set ${slot} to ${change.pokemon.name}.`;
  return `An organizer cleared ${change.previous?.name ?? 'a pick'} from ${slot}.`;
}
