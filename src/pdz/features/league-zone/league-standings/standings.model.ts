import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { signedNumber } from '@pdz/shared/data/diff/diff.component';
import { ResultBoxResult } from '@pdz/shared/data/result-box/result-box.component';

export const TRAIL_NARROW_COUNT = 5;

const ELIMINATION_TYPES = new Set([
  'single-elimination',
  'double-elimination',
  'triple-elimination',
]);

export type StandingsStage = {
  id: string;
  label: string;
  table: League.TeamStandingsTable;
  cuts: League.StandingsCut[];
};

export type TrailSlot = {
  round: number;
  kind: 'played' | 'upcoming' | 'open';
  result: ResultBoxResult | null;
  letter: string;
  logo: string | null;
  opponent: string | null;
  label: string;
  matchupSlug: string | null;
  narrow: boolean;
};

export type RunPart = 'solo' | 'start' | 'mid' | 'end';

export type RibbonSlot = TrailSlot & {
  run: RunPart;
  runLabel: string;
  narrowRun: RunPart;
  narrowLabel: string;
};

export type CrowdMark = {
  grade: number;
  rank: number | null;
  of: number;
  preseason: boolean;
};

const OUTCOME_RESULT: Record<
  Exclude<League.StandingOutcome, 't'>,
  ResultBoxResult
> = {
  w: 'win',
  d: 'draw',
  l: 'loss',
  ff: 'loss',
};

const OUTCOME_LETTER: Record<Exclude<League.StandingOutcome, 't'>, string> = {
  w: 'W',
  d: 'D',
  l: 'L',
  ff: 'FF',
};

const OUTCOME_VERB: Record<Exclude<League.StandingOutcome, 't'>, string> = {
  w: 'Won',
  d: 'Drew',
  l: 'Lost',
  ff: 'Forfeited',
};

export function standingsStages(
  response: League.StandingsResponse,
): StandingsStage[] {
  const stages = response.filters
    .filter(
      (filter) =>
        filter.value !== 'all' &&
        !ELIMINATION_TYPES.has(filter.type ?? '') &&
        !!response.views[filter.value]?.teamStandings.teams.length,
    )
    .map(
      (filter): StandingsStage => ({
        id: filter.value,
        label: filter.label,
        table: response.views[filter.value].teamStandings,
        cuts: filter.cuts ?? [],
      }),
    );
  if (stages.length) return stages;
  const all = response.views['all']?.teamStandings;
  return all?.teams.length
    ? [{ id: 'teams', label: 'Teams', table: all, cuts: [] }]
    : [];
}

export function roundName(
  rounds: readonly { name: string }[],
  index: number,
): string {
  return rounds[index]?.name || `Round ${index + 1}`;
}

export function stageRoundCount(table: League.TeamStandingsTable): number {
  let last = -1;
  for (const team of table.teams)
    team.results.forEach((result, index) => {
      if (result && index > last) last = index;
    });
  return last + 1;
}

export function latestPlayedRound(
  tables: readonly League.TeamStandingsTable[],
): number {
  let latest = -1;
  for (const table of tables)
    for (const team of table.teams)
      team.results.forEach((result, index) => {
        if (result && result.outcome !== 't' && index > latest) latest = index;
      });
  return latest;
}

export function narrowWindow(
  roundCount: number,
  latest: number,
): { start: number; end: number } {
  const end = Math.min(roundCount - 1, latest + 1);
  return { start: Math.max(0, end - TRAIL_NARROW_COUNT + 1), end };
}

function scoreText(result: NonNullable<League.StandingResult>): string {
  return result.for !== undefined && result.against !== undefined
    ? ` ${result.for}–${result.against}`
    : '';
}

export function trailSlots(
  results: readonly League.StandingResult[],
  rounds: readonly { name: string }[],
  latest: number,
): TrailSlot[] {
  const count = Math.max(rounds.length, results.length);
  const { start, end } = narrowWindow(count, latest);
  return Array.from({ length: count }, (_, index): TrailSlot => {
    const result = results[index] ?? null;
    const name = roundName(rounds, index);
    const opponent = result?.opponent?.name ?? null;
    const versus = opponent ? ` vs ${opponent}` : '';
    const base = {
      round: index,
      logo: getTeamLogoSrc(result?.opponent?.logo) ?? null,
      opponent,
      matchupSlug: result?.matchupSlug ?? null,
      narrow: index >= start && index <= end,
    };
    if (!result)
      return {
        ...base,
        kind: 'open',
        result: null,
        letter: '',
        label: `${name}: no match`,
      };
    if (result.outcome === 't')
      return {
        ...base,
        kind: 'upcoming',
        result: null,
        letter: '',
        label: `${name}${opponent ? `: vs ${opponent}` : ': to be decided'}`,
      };
    return {
      ...base,
      kind: 'played',
      result: OUTCOME_RESULT[result.outcome],
      letter: OUTCOME_LETTER[result.outcome],
      label: `${name}: ${OUTCOME_VERB[result.outcome]}${scoreText(result)}${versus}`,
    };
  });
}

function joins(a: TrailSlot | undefined, b: TrailSlot | undefined): boolean {
  return (
    !!a && !!b && a.kind === 'played' && b.kind === 'played' && a.letter === b.letter
  );
}

function runParts(
  slots: readonly TrailSlot[],
): { part: RunPart; label: string }[] {
  const parts = slots.map((slot, index) => {
    const before = joins(slots[index - 1], slot);
    const after = joins(slot, slots[index + 1]);
    const part: RunPart = before
      ? after
        ? 'mid'
        : 'end'
      : after
        ? 'start'
        : 'solo';
    return { part, label: '' };
  });
  let start = 0;
  while (start < slots.length) {
    let end = start;
    while (joins(slots[end], slots[end + 1])) end++;
    const length = end - start + 1;
    parts[start].label =
      length > 1 ? `${slots[start].letter}${length}` : slots[start].letter;
    start = end + 1;
  }
  return parts;
}

export function ribbonSlots(slots: readonly TrailSlot[]): RibbonSlot[] {
  const full = runParts(slots);
  const shown = slots.flatMap((slot, index) => (slot.narrow ? [index] : []));
  const narrow = runParts(shown.map((index) => slots[index]));
  const narrowAt = new Map(shown.map((index, at) => [index, narrow[at]]));
  return slots.map((slot, index) => ({
    ...slot,
    run: full[index].part,
    runLabel: full[index].label,
    narrowRun: narrowAt.get(index)?.part ?? 'solo',
    narrowLabel: narrowAt.get(index)?.label ?? '',
  }));
}

export function crowdMarks(rankings: {
  crowd: {
    team: string;
    median: number | null;
    rank: number | null;
  }[];
  preseason: {
    teams: { team: string; median: number | null; rank: number | null }[];
  } | null;
}): Map<string, CrowdMark> {
  const source = rankings.preseason?.teams ?? rankings.crowd;
  const preseason = !!rankings.preseason;
  const of = source.filter((entry) => entry.rank !== null).length;
  const marks = new Map<string, CrowdMark>();
  for (const entry of source) {
    if (entry.median === null || entry.rank === null) continue;
    marks.set(entry.team, {
      grade: entry.median,
      rank: entry.rank,
      of,
      preseason,
    });
  }
  return marks;
}

export type PokemonRow = League.PokemonStanding & {
  teams: { name: string; logo?: string }[];
};

export function pokemonRows(
  standings: readonly League.PokemonStanding[],
  combined: boolean,
): PokemonRow[] {
  if (!combined)
    return standings.map((pokemon) => ({
      ...pokemon,
      teams: [{ name: pokemon.teamName, logo: getTeamLogoSrc(pokemon.logo) }],
    }));

  const groups = new Map<string, League.PokemonStanding[]>();
  for (const pokemon of standings) {
    const group = groups.get(pokemon.id);
    if (group) group.push(pokemon);
    else groups.set(pokemon.id, [pokemon]);
  }

  return Array.from(groups.values()).map((group): PokemonRow => {
    const [first] = group;
    const brought = group.reduce((sum, p) => sum + p.record.brought, 0);
    const kills = group.reduce((sum, p) => sum + p.record.kills, 0);
    const deaths = group.reduce((sum, p) => sum + p.record.deaths, 0);
    const teams = new Map<string, { name: string; logo?: string }>();
    for (const pokemon of group)
      teams.set(pokemon.teamId ?? pokemon.teamName, {
        name: pokemon.teamName,
        logo: getTeamLogoSrc(pokemon.logo),
      });
    return {
      ...first,
      direction: undefined,
      teams: [...teams.values()],
      record: { brought, kills, deaths, diff: kills - deaths },
      rounds: mergeRounds(group),
    };
  });
}

function mergeRounds(
  group: readonly League.PokemonStanding[],
): (League.PokemonRoundStat | null)[] | undefined {
  if (!group.some((pokemon) => pokemon.rounds)) return undefined;
  const length = Math.max(...group.map((pokemon) => pokemon.rounds?.length ?? 0));
  return Array.from({ length }, (_, index) => {
    const stats = group
      .map((pokemon) => pokemon.rounds?.[index])
      .filter((stat): stat is League.PokemonRoundStat => !!stat);
    if (!stats.length) return null;
    if (stats.length === 1) return stats[0];
    return {
      games: stats.reduce((sum, stat) => sum + stat.games, 0),
      kills: stats.reduce((sum, stat) => sum + stat.kills, 0),
      deaths: stats.reduce((sum, stat) => sum + stat.deaths, 0),
    };
  });
}

export type PokemonSlot = {
  round: number;
  kind: 'played' | 'benched' | 'upcoming' | 'open';
  result: ResultBoxResult | null;
  kills: number;
  logo: string | null;
  label: string;
  matchupSlug: string | null;
  narrow: boolean;
};

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function pokemonSlots(
  row: League.PokemonStanding,
  teamResults: readonly League.StandingResult[] | null,
  rounds: readonly { name: string }[],
  count: number,
  latest: number,
): PokemonSlot[] {
  const named = Array.from({ length: count }, (_, index) => ({
    name: roundName(rounds, index),
  }));
  const team = teamResults
    ? trailSlots(teamResults.slice(0, count), named, latest)
    : null;
  const { start, end } = narrowWindow(count, latest);
  return named.map(({ name }, index): PokemonSlot => {
    const stat = row.rounds?.[index] ?? null;
    const match = team?.[index] ?? null;
    const base = {
      round: index,
      narrow: index >= start && index <= end,
      kills: 0,
      result: null,
      logo: null,
      matchupSlug: match?.matchupSlug ?? null,
    };
    if (stat) {
      const net = stat.kills - stat.deaths;
      const faints = stat.deaths ? `, ${plural(stat.deaths, 'faint')}` : '';
      const games = stat.games > 1 ? ` in ${plural(stat.games, 'game')}` : '';
      const versus = stat.opponent ? ` vs ${stat.opponent}` : '';
      return {
        ...base,
        kind: 'played',
        result: net > 0 ? 'win' : net < 0 ? 'loss' : 'draw',
        kills: stat.kills,
        label: `${name}: ${plural(stat.kills, 'KO')}${faints}${games}${versus}`,
        matchupSlug: stat.matchupSlug ?? base.matchupSlug,
      };
    }
    if (match?.kind === 'upcoming')
      return { ...base, kind: 'upcoming', logo: match.logo, label: match.label };
    if (match?.kind === 'open' || (!team && index > latest))
      return {
        ...base,
        kind: 'open',
        label: match ? match.label : `${name}: not played yet`,
      };
    return {
      ...base,
      kind: 'benched',
      label: `${name}: not brought${match?.opponent ? ` vs ${match.opponent}` : ''}`,
    };
  });
}

export type LeaderEntry = { row: PokemonRow; display: string };

export type LeaderBoard = {
  id: string;
  title: string;
  icon: string;
  note: string;
  entries: LeaderEntry[];
};

const LEADER_COUNT = 5;

function top(
  rows: readonly PokemonRow[],
  compare: (a: PokemonRow, b: PokemonRow) => number,
  display: (row: PokemonRow) => string,
): LeaderEntry[] {
  return [...rows]
    .sort(compare)
    .slice(0, LEADER_COUNT)
    .map((row) => ({ row, display: display(row) }));
}

export function leaderBoards(rows: readonly PokemonRow[]): LeaderBoard[] {
  const played = rows.filter((row) => row.record.brought > 0);
  const mostGames = Math.max(0, ...played.map((row) => row.record.brought));
  const minGames = Math.max(2, Math.ceil(mostGames / 2));
  const regulars = played.filter((row) => row.record.brought >= minGames);
  const rate = (row: PokemonRow) => row.record.kills / row.record.brought;
  const survival = (row: PokemonRow) =>
    1 - row.record.deaths / row.record.brought;
  const note = `${minGames}+ games`;
  const boards: LeaderBoard[] = [
    {
      id: 'kos',
      title: 'Most KOs',
      icon: 'swords',
      note: '',
      entries: top(
        played,
        (a, b) =>
          b.record.kills - a.record.kills || a.record.brought - b.record.brought,
        (row) => `${row.record.kills}`,
      ),
    },
    {
      id: 'diff',
      title: 'Best +/−',
      icon: 'trending_up',
      note: '',
      entries: top(
        played,
        (a, b) => b.record.diff - a.record.diff || b.record.kills - a.record.kills,
        (row) => signedNumber(row.record.diff),
      ),
    },
    {
      id: 'rate',
      title: 'KOs per Game',
      icon: 'bolt',
      note,
      entries: top(
        regulars,
        (a, b) => rate(b) - rate(a) || b.record.brought - a.record.brought,
        (row) => rate(row).toFixed(2),
      ),
    },
    {
      id: 'survival',
      title: 'Survival Rate',
      icon: 'shield',
      note,
      entries: top(
        regulars,
        (a, b) =>
          survival(b) - survival(a) ||
          b.record.brought - a.record.brought ||
          b.record.kills - a.record.kills,
        (row) => `${Math.round(survival(row) * 100)}%`,
      ),
    },
    {
      id: 'games',
      title: 'Most Games',
      icon: 'event_repeat',
      note: '',
      entries: top(
        played,
        (a, b) =>
          b.record.brought - a.record.brought || b.record.kills - a.record.kills,
        (row) => `${row.record.brought}`,
      ),
    },
  ];
  return boards.filter((board) => board.entries.length);
}
