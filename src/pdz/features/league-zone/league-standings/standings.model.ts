import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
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
    };
  });
}
