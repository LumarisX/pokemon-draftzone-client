import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  Schedule,
  Viewer,
  featuredMatch,
  hasResults,
  playRules,
  quickLinks,
  recentTrades,
  roundViews,
  seasonTrack,
  standingsPreview,
  startingRound,
  teamStandings,
  topPokemon,
} from './tournament-landing.model';

const BASE = ['/', 'leagues', 'demo', 'tournaments', 'mid-season'];
const MISTY: Viewer = { teamSlug: 'dallas-starmies' };

type Recorded = {
  info: League.LeagueInfo;
  schedule: Schedule;
  standings: League.StandingsResponse;
  trades: { rounds: Parameters<typeof recentTrades>[0] };
};

function recorded(stage: string): Recorded {
  return JSON.parse(
    readFileSync(
      join(process.cwd(), `src/assets/demo/league/${stage}.json`),
      'utf8',
    ),
  ).responses;
}

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function liveMatches(schedule: Schedule): League.Matchup[] {
  return schedule.rounds[schedule.currentRoundIndex].stages.flatMap(
    (stage) => stage.matchups,
  );
}

describe('tournament landing', () => {
  const data = recorded('mid-season');
  const ranks = teamStandings(data.standings);
  const before = Math.min(
    ...liveMatches(data.schedule)
      .filter((match) => !match.winner)
      .map((match) => new Date(match.scheduledDate ?? 0).getTime()),
  );

  it("features the viewer's unplayed match with their side first", () => {
    const match = featuredMatch(data.schedule, ranks, BASE, MISTY, before);
    expect(match?.heading).toBe('Your Match');
    expect(match?.team1.name).toBe('Dallas Starmies');
    expect(match?.team1.pokemon?.length).toBe(8);
    expect(match?.scheduledAt).toBeTruthy();
    expect(match?.note).toBeNull();
  });

  it('features the next scheduled match for a spectator', () => {
    const match = featuredMatch(data.schedule, ranks, BASE, null, before);
    expect(match?.heading).toBe('Next Up');
    expect(match?.team1.name).toBe('Cinnabar Reds');
  });

  it('falls back to the best-ranked open match, then to a result', () => {
    const schedule: Schedule = copy(data.schedule);
    for (const match of liveMatches(schedule)) match.scheduledDate = null;
    const watch = featuredMatch(schedule, ranks, BASE, null, before);
    expect(watch?.heading).toBe('Match to Watch');
    expect(watch?.team1.name).toBe('Dallas Starmies');
    expect(watch?.scheduledAt).toBeNull();
    expect(watch?.note).toBeTruthy();

    for (const match of liveMatches(schedule)) match.winner = 'side1';
    expect(featuredMatch(schedule, ranks, BASE, null, before)?.heading).toBe(
      'Latest Result',
    );
  });

  it('features nothing when the live round has no matchups', () => {
    const schedule: Schedule = copy(data.schedule);
    schedule.rounds[schedule.currentRoundIndex].stages = [];
    expect(featuredMatch(schedule, ranks, BASE, null, before)).toBeNull();
  });

  it("puts the viewer's match first in its round", () => {
    const rounds = roundViews(data.schedule, BASE, MISTY);
    for (const round of rounds.slice(0, 7))
      expect(round.groups[0].matches[0].yours).toBe(true);
    expect(rounds[4].note).toMatch(/^1 of 4 played, due /);
    expect(rounds[0].note).toBe('All played');
  });

  it('opens on the live round, or the first before the season', () => {
    expect(startingRound(data.schedule)).toBe(4);
    expect(startingRound({ ...data.schedule, currentRoundIndex: -1 })).toBe(0);
    expect(hasResults(data.schedule)).toBe(true);
    expect(hasResults({ rounds: [], currentRoundIndex: -1 })).toBe(false);
  });

  it('marks where the season stands', () => {
    const states = (stage: string) => {
      const { info, schedule } = recorded(stage);
      const now = new Date(info.signUpDeadline).getTime() - 1000;
      return seasonTrack(info, schedule, now).map((step) => step.state);
    };
    expect(states('sign-ups')).toEqual(['current', 'next', 'next']);
    expect(states('draft')).toEqual(['done', 'current', 'next']);
    expect(states('mid-season')).toEqual(['done', 'done', 'current']);
    expect(states('finished')).toEqual(['done', 'done', 'done']);
  });

  it('keeps the viewer in the standings when they fall below the cut-off', () => {
    const standings: League.StandingsResponse = copy(data.standings);
    const table = standings.views['regular-season'].teamStandings;
    const mine = table.teams.find(
      (team) => team.teamSlug === 'dallas-starmies',
    )!;
    const others = table.teams.filter((team) => team !== mine);
    table.teams = [
      ...others,
      ...others.map((team) => ({ ...team, id: `${team.id}-b` })),
      mine,
    ];
    const [group] = standingsPreview(standings, BASE, MISTY);
    expect(group.rows).toHaveLength(9);
    expect(group.rows[8]).toMatchObject({ yours: true, rank: 15 });
    expect(group.rows[3].cut).toBe('Playoffs');
  });

  it('ranks Pokémon by KOs for the season', () => {
    const season = topPokemon(data.standings, BASE);
    expect(season[0]).toMatchObject({ kills: 9 });
    expect(season).toHaveLength(5);
  });

  it('explains the format and ruleset, and still names unknown ones', () => {
    const formats: Parameters<typeof playRules>[1] = [
      ['Singles', [{ id: 'Singles', desc: '1v1; Level 100' }]],
    ];
    expect(playRules(data.info, formats, [])).toEqual([
      { label: 'Format', value: 'Singles', detail: '1v1, Level 100' },
      { label: 'Ruleset', value: 'Paldea Dex', detail: '' },
    ]);
  });

  it('shows the ruleset by its label', () => {
    const info = { ...data.info, ruleset: 'Champions MD' };
    const rulesets: Parameters<typeof playRules>[2] = [
      ['Champions', [{ id: 'Champions MD', label: 'Champions Reg M-D' }]],
    ];
    expect(playRules(info, [], rulesets)[1].value).toBe('Champions Reg M-D');
  });

  it('links to Discord only when the league has set a valid invite', () => {
    const labels = (discord?: string) =>
      quickLinks({ ...data.info, discord }, BASE).map((link) => link.label);
    const pages = [
      'Teams',
      'Draft Pools',
      'Tier List',
      'Rules',
      'Power Rankings',
    ];
    expect(labels()).toEqual(pages);
    expect(labels('https://discord.gg/abc123')).toEqual([...pages, 'Discord']);
  });

  it('lists only approved trades, newest first', () => {
    const trades = recentTrades(data.trades.rounds);
    expect(trades.every((trade) => trade.status === 'APPROVED')).toBe(true);
    const times = trades.map((trade) => new Date(trade.timestamp).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});
