import { ordinal } from '@pdz/features/leagues-home/leagues-home.model';
import { League } from '../league.interface';

export type DropLine = { where: string; what: string; reason: string | null };

const DROP_PHASES: Partial<Record<League.TournamentLifecyclePhase, string>> = {
  drafting: 'during the draft',
  matches: 'mid-season',
  completed: 'after the season',
};

function plural(count: number, word: string): string {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

export function backgroundSummary(background: League.CoachBackground): string {
  if (background.status === 'new') return 'New to DraftZone';
  if (background.status === 'new-here')
    return `New here · ${plural(background.elsewhere.seasons, 'season')} in ${plural(background.elsewhere.leagues, 'league')}`;
  return `Returning · ${plural(background.here.seasons, 'season')} here`;
}

export function dropSummary(background: League.CoachBackground): string | null {
  const { count, of } = background.drops;
  if (!count) return null;
  return `Dropped ${count} of ${plural(of, 'season')}`;
}

export function lastSeasonResult(
  last: NonNullable<League.CoachBackground['here']['last']>,
): string {
  if (last.dropped) return 'Dropped';
  if (last.inProgress) return 'In progress';
  const parts: string[] = [];
  if (last.placement)
    parts.push(
      last.placement.champion
        ? 'Champion'
        : `${ordinal(last.placement.placement)} of ${last.placement.of}`,
    );
  if (last.record) parts.push(`${last.record.wins}–${last.record.losses}`);
  return parts.join(' · ') || 'Finished';
}

export function elsewhereSummary(background: League.CoachBackground): string {
  const elsewhere = background.elsewhere;
  if (!elsewhere.seasons) return 'No other leagues';
  return [
    `${plural(elsewhere.seasons, 'season')} in ${plural(elsewhere.leagues, 'league')}`,
    `${elsewhere.wins}–${elsewhere.losses}`,
    ...(elsewhere.titles ? [plural(elsewhere.titles, 'title')] : []),
    ...(elsewhere.best
      ? [`best ${ordinal(elsewhere.best.placement)} of ${elsewhere.best.of}`]
      : []),
  ].join(' · ');
}

export function dropLines(background: League.CoachBackground): DropLine[] {
  return background.drops.entries.map((entry) => {
    const who =
      entry.source === 'coach'
        ? 'Left'
        : entry.source === 'organizer'
          ? 'Dropped by organizers'
          : 'Dropped';
    const when = entry.phase ? DROP_PHASES[entry.phase] : undefined;
    return {
      where: `${entry.leagueName} · ${entry.tournamentName ?? 'Private tournament'}`,
      what: when ? `${who} ${when}` : who,
      reason: entry.reason,
    };
  });
}
