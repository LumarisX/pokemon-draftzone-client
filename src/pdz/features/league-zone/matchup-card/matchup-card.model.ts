import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import type { MatchupTeam } from '@pdz/shared/data/matchup/matchup.component';
import { formatMatchTime } from '@pdz/shared/time/timezone';

export type MatchupCardSlotStatus = 'winner' | 'loser' | 'undecided';

export interface MatchupCardSlot {
  name: string;
  coach: string | null;
  logo?: string;
  slug: string | null;
  pending: boolean;
  status: MatchupCardSlotStatus;
  score: number | null;
  link: string[] | null;
  sourceId: string | null;
}

export interface MatchupCard {
  id: string;
  label: string;
  decided: boolean;
  forfeit: boolean;
  advanced?: boolean;
  slots: [MatchupCardSlot, MatchupCardSlot];
  viewLink: string[] | null;
  breakdownLink: string[] | null;
  replays: string[];
  when?: { date: string; exact: boolean } | null;
  late?: boolean;
}

export function matchupCardTeam(slot: MatchupCardSlot): MatchupTeam {
  return {
    name: slot.name,
    logo: getTeamLogoSrc(slot.logo),
    coach: slot.coach,
    link: slot.link,
    pending: slot.pending,
    selectable: !!slot.sourceId,
    score: slot.score,
    result:
      slot.status === 'winner'
        ? 'win'
        : slot.status === 'loser'
          ? 'loss'
          : null,
  };
}

export function matchTimeText(
  when: { date: string; exact: boolean },
  late?: boolean,
): string {
  const text = formatMatchTime(when.date, when.exact);
  if (!late) return text;
  return `Late, ${when.exact ? text : text.replace(/^Due/, 'due')}`;
}
