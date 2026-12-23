import { League } from '@pdz/features/league-zone/league.interface';
import { TEAM_NAMES, teamLogo } from './about.fixtures';

type SampleMatch = {
  round: number;
  winner: string;
  loser: string;
  margin: number;
};

const STARMIES = TEAM_NAMES.team1;
const MANECTRICS = TEAM_NAMES.team2;
const REDS = 'Cinnabar Reds';
const LYCANROCS = 'Arizona Lycanrocs';
const VILEPLUME = 'Minnesota Vileplume';
const POISONS = 'Indiana Poisons';

const TEAMS = [STARMIES, MANECTRICS, REDS, LYCANROCS, VILEPLUME, POISONS];

const match = (
  round: number,
  winner: string,
  loser: string,
  margin: number,
): SampleMatch => ({ round, winner, loser, margin });

const PLAYED: readonly SampleMatch[] = [
  match(0, STARMIES, POISONS, 2),
  match(0, MANECTRICS, VILEPLUME, 3),
  match(0, LYCANROCS, REDS, 1),
  match(1, STARMIES, VILEPLUME, 1),
  match(1, POISONS, LYCANROCS, 2),
  match(1, MANECTRICS, REDS, 2),
  match(2, LYCANROCS, STARMIES, 3),
  match(2, REDS, VILEPLUME, 2),
  match(2, MANECTRICS, POISONS, 4),
  match(3, STARMIES, REDS, 2),
  match(3, LYCANROCS, MANECTRICS, 1),
  match(3, VILEPLUME, POISONS, 4),
];

export const REPORTS: readonly SampleMatch[] = [
  match(4, POISONS, REDS, 3),
  match(4, LYCANROCS, VILEPLUME, 2),
  match(4, STARMIES, MANECTRICS, 4),
];

export const SAMPLE_ROUNDS = [1, 2, 3, 4, 5].map((round) => ({
  name: `Round ${round}`,
}));

export const SAMPLE_CUTS: readonly League.StandingsCut[] = [
  { after: 4, label: 'Playoffs' },
];

function standing(
  name: string,
  approved: ReadonlySet<number>,
): League.TeamStandingData {
  const results: League.StandingResult[] = SAMPLE_ROUNDS.map(() => null);
  let wins = 0;
  let losses = 0;
  let pokemonDiff = 0;

  const record = (entry: SampleMatch, counted: boolean) => {
    if (entry.winner !== name && entry.loser !== name) return;
    const won = entry.winner === name;
    const opponent = {
      name: won ? entry.loser : entry.winner,
      teamSlug: '',
      logo: teamLogo(won ? entry.loser : entry.winner),
    };
    if (!counted) {
      results[entry.round] = { outcome: 't', score: 0, opponent };
      return;
    }
    const score = won ? entry.margin : -entry.margin;
    if (won) wins += 1;
    else losses += 1;
    pokemonDiff += score;
    results[entry.round] = {
      outcome: won ? 'w' : 'l',
      score,
      for: won ? entry.margin : 0,
      against: won ? 0 : entry.margin,
      opponent,
    };
  };

  PLAYED.forEach((entry) => record(entry, true));
  REPORTS.forEach((entry, index) => record(entry, approved.has(index)));

  return {
    id: name,
    name,
    logo: teamLogo(name),
    coach: '',
    results,
    streak: 0,
    wins,
    losses,
    gameDiff: wins - losses,
    pokemonDiff,
  };
}

function ranked(approved: ReadonlySet<number>): League.TeamStandingData[] {
  return TEAMS.map((name) => standing(name, approved)).sort(
    (a, b) => b.wins - a.wins || b.pokemonDiff - a.pokemonDiff,
  );
}

const BEFORE = ranked(new Set()).map((team) => team.id);

export function sampleStandings(
  approved: ReadonlySet<number>,
): League.TeamStandingsTable {
  return {
    diffMode: 'pokemon',
    teams: ranked(approved).map((team, index) => ({
      ...team,
      direction: BEFORE.indexOf(team.id) - index,
    })),
  };
}
