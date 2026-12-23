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

export function matchTimeText(
  when: { date: string; exact: boolean },
  late?: boolean,
): string {
  const text = formatMatchTime(when.date, when.exact);
  if (!late) return text;
  return `Late, ${when.exact ? text : text.replace(/^Due/, 'due')}`;
}
