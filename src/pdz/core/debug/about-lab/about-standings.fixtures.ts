import { League } from '@pdz/features/league-zone/league.interface';
import { TEAM_NAMES } from './about-lab.fixtures';

type SampleMatch = {
  round: number;
  winner: string;
  loser: string;
  margin: number;
};

const TIDAL = TEAM_NAMES.team1;
const VOLT = TEAM_NAMES.team2;
const CINDER = 'Cinder Crew';
const FROST = 'Frostbite Five';
const SAND = 'Sandstorm Squad';
const OWLS = 'Midnight Owls';

const TEAMS = [TIDAL, VOLT, CINDER, FROST, SAND, OWLS];

const match = (
  round: number,
  winner: string,
  loser: string,
  margin: number,
): SampleMatch => ({ round, winner, loser, margin });

const PLAYED: readonly SampleMatch[] = [
  match(0, TIDAL, OWLS, 2),
  match(0, VOLT, SAND, 3),
  match(0, FROST, CINDER, 1),
  match(1, TIDAL, SAND, 1),
  match(1, OWLS, FROST, 2),
  match(1, VOLT, CINDER, 2),
  match(2, FROST, TIDAL, 3),
  match(2, CINDER, SAND, 2),
  match(2, VOLT, OWLS, 4),
  match(3, TIDAL, CINDER, 2),
  match(3, FROST, VOLT, 1),
  match(3, SAND, OWLS, 4),
];

export const REPORTS: readonly SampleMatch[] = [
  match(4, OWLS, CINDER, 3),
  match(4, FROST, SAND, 2),
  match(4, TIDAL, VOLT, 4),
];

export const SAMPLE_ROUNDS = [1, 2, 3, 4, 5].map((week) => ({
  name: `Week ${week}`,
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
