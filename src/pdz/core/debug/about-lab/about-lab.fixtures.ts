import { HomeRow } from '@pdz/features/leagues-home/leagues-home.model';
import { League } from '@pdz/features/league-zone/league.interface';
import { DraftOptions, Pokemon } from '@pdz/core/utils/pokemon';
import { TeamSlot } from '@pdz/core/utils/versus';
import { MatchKo } from '@pdz/features/drafts/matchup-overview/matchup.model';
import {
  KoSide,
  koGraphFromStatuses,
  koKey,
} from '@pdz/shared/widgets/ko-score/ko-graph.model';
import { KoRecapGame } from '@pdz/shared/widgets/ko-score/ko-recap.component';
import { ABOUT_MATCHUP } from './about-matchup.data';

export const TEAM_NAMES: Record<TeamSlot, string> = {
  team1: 'Tidal Tyrants',
  team2: 'Volt Vanguard',
};

type SamplePokemon = Pokemon<DraftOptions>;

const roster = (index: 0 | 1): SamplePokemon[] =>
  ABOUT_MATCHUP.summary[index].team.map(({ id, name }) => ({ id, name }));

export const ROSTERS: Record<TeamSlot, SamplePokemon[]> = {
  team1: roster(0),
  team2: roster(1),
};

const SNAKE: readonly TeamSlot[] = [
  'team1',
  'team2',
  'team2',
  'team1',
  'team1',
  'team2',
];

export const SAMPLE_PICKS = SNAKE.map((slot, index) => ({
  slot,
  pokemon:
    ROSTERS[slot][SNAKE.slice(0, index).filter((team) => team === slot).length],
}));

const COSTS = [18, 16, 15, 11, 10, 9, 8, 6];

export const PLAN_BUDGET = 100;

export const SAMPLE_PLAN = ABOUT_MATCHUP.summary[0].team.map(
  ({ id, name, types }, index) => ({
    pokemon: { id, name },
    types,
    cost: COSTS[index],
  }),
);

const played = (side: KoSide): SamplePokemon[] =>
  ROSTERS[side === 'side1' ? 'team1' : 'team2'].slice(0, 6);

const SURVIVORS: readonly string[] = ['dragapult', 'kingambit'];

const KOS: readonly (readonly [victim: string, attacker: string, note?: string])[] = [
  ['greattusk', 'dragapult', 'Shadow Ball'],
  ['garchomp', 'ironmoth'],
  ['gholdengo', 'kingambit', 'Sucker Punch'],
  ['rotomwash', 'meowscarada', 'Flower Trick'],
  ['ironmoth', 'gliscor', 'Earthquake'],
  ['meowscarada', 'kingambit'],
  ['clefable', 'corviknight', 'Iron Head'],
  ['gliscor', 'toxapex', 'Ice Beam'],
  ['corviknight', 'rotomwash', 'Hydro Pump'],
  ['toxapex', 'dragapult'],
];

function koRef(id: string): MatchKo['victim'] {
  return {
    team: played('side1').some((pokemon) => pokemon.id === id) ? 'a' : 'b',
    pokemon: id,
  };
}

export const SAMPLE_GAME: KoRecapGame = {
  rosters: { side1: played('side1'), side2: played('side2') },
  graph: koGraphFromStatuses(
    (['side1', 'side2'] as const).flatMap((side) =>
      played(side).map(({ id }) => ({
        key: koKey(side, id),
        status: SURVIVORS.includes(id)
          ? ('survived' as const)
          : ('fainted' as const),
      })),
    ),
    KOS.map(([victim, attacker, note]) => ({
      victim: koRef(victim),
      attacker: koRef(attacker),
      indirect: false,
      ...(note ? { note } : {}),
    })),
  ),
  kills: null,
};

function sampleLeague(
  name: string,
  description: string,
  tournament: string,
  format: string,
  ruleset: string,
  closesInDays: number,
): League.DirectoryLeague {
  const slug = name.toLowerCase().replaceAll(' ', '-');
  return {
    name,
    leagueSlug: slug,
    description,
    logo: null,
    status: 'signups',
    role: null,
    tournaments: [
      {
        name: tournament,
        tournamentSlug: 'sample',
        format,
        ruleset,
        status: 'signups',
        signUpDeadline: new Date(
          Date.now() + closesInDays * 24 * 60 * 60 * 1000,
        ).toISOString(),
        draftStart: null,
        teamSlug: null,
        applied: false,
      },
    ],
  };
}

export const SAMPLE_LEAGUES: League.DirectoryLeague[] = [
  sampleLeague(
    'Harbor Draft League',
    'Weekly matches, new coaches welcome',
    'Season 5',
    'Singles',
    'Gen9 NatDex',
    9,
  ),
  sampleLeague(
    'Summit Doubles',
    'A small VGC league with a time bank draft',
    'Winter Cup',
    'VGC',
    'Paldea Dex',
    16,
  ),
];

export const SAMPLE_TRACKED: HomeRow = {
  id: 'about-tracked',
  kind: 'external',
  roles: { coach: true, organizer: false },
  phase: 'season',
  leagueName: 'Lakeside Draft Circuit',
  tournamentName: null,
  logo: null,
  format: 'Singles',
  ruleset: 'Gen9 NatDex',
  rosterSize: null,
  teams: [
    {
      slug: null,
      poolSlug: null,
      phase: 'season',
      name: TEAM_NAMES.team1,
      logo: null,
      pokemon: ROSTERS.team1,
      record: { wins: 3, draws: 0, losses: 1 },
      form: [],
      standing: null,
      draft: null,
    },
  ],
  hosted: null,
  external: { slug: 'sample' },
  items: [
    {
      kind: 'match',
      tier: 'soon',
      when: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      exactTime: true,
      matchup: {
        slug: null,
        id: 'sample',
        round: 'Week 5',
        opponent: {
          name: TEAM_NAMES.team2,
          coach: null,
          logo: null,
          teamSlug: null,
        },
      },
    },
  ],
};

export const SAMPLE_JOINED: HomeRow = {
  id: 'about-joined',
  kind: 'hosted',
  roles: { coach: true, organizer: false },
  phase: 'drafting',
  leagueName: 'Harbor Draft League',
  tournamentName: 'Season 5',
  logo: null,
  format: 'Singles',
  ruleset: 'Gen9 NatDex',
  rosterSize: 8,
  teams: [
    {
      slug: 'sample',
      poolSlug: 'sample',
      phase: 'drafting',
      name: TEAM_NAMES.team1,
      logo: null,
      pokemon: ROSTERS.team1.slice(0, 5),
      record: null,
      form: [],
      standing: null,
      draft: {
        picksMade: 5,
        rosterSize: 8,
        onClock: true,
        round: 6,
        pick: 41,
      },
    },
  ],
  hosted: { leagueSlug: 'harbor-draft-league', tournamentSlug: 'sample' },
  external: null,
  items: [
    {
      kind: 'pick',
      tier: 'now',
      when: new Date(Date.now() + 102 * 60 * 1000).toISOString(),
      team: 'sample',
    },
  ],
};
