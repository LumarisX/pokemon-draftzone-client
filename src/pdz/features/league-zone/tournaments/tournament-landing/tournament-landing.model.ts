import { orderForViewer } from '@pdz/core/utils/versus';
import { League, TradeLog } from '@pdz/features/league-zone/league.interface';
import {
  discordInviteUrl,
  formatCountdown,
  getTeamLogoSrc,
} from '@pdz/features/league-zone/league.util';
import {
  pokemonRows,
  standingsStages,
} from '@pdz/features/league-zone/league-standings/standings.model';
import {
  MatchupCard,
  matchTimeText,
  matchupCardTeam,
} from '@pdz/features/league-zone/matchup-card/matchup-card.model';
import { scheduleMatchupToCard } from '@pdz/features/league-zone/matchup-card/schedule-matchup.adapter';
import { tournamentLinkGroups } from '../tournament-links';
import { MatchupTeam } from '@pdz/shared/data/matchup/matchup.component';

const HOUR = 60 * 60 * 1000;
const STARTED_GRACE = 2 * HOUR;
const UNRANKED = 1000;

export const STANDINGS_ROWS = 8;
export const TOP_POKEMON_ROWS = 5;
export const RECENT_TRADE_ROWS = 3;

export type SeasonStage = 'signups' | 'draft' | 'season' | 'final';

export type Schedule = {
  rounds: League.ScheduleRound[];
  currentRoundIndex: number;
};

export type TrackStep = {
  id: 'signups' | 'draft' | 'season';
  label: string;
  state: 'done' | 'current' | 'next';
  detail: string;
  segments: number;
  value: number;
  max: number;
};

export type TeamStanding = {
  rank: number;
  wins: number;
  draws: number;
  losses: number;
};

export type MatchRow = {
  id: string;
  label: string;
  team1: MatchupTeam;
  team2: MatchupTeam;
  yours: boolean;
  link: string[] | null;
  decided: boolean;
  status: string | null;
  tone: 'muted' | 'late' | 'forfeit';
  replays: string[];
};

export type RoundView = {
  id: string;
  name: string;
  note: string;
  groups: { id: string; name: string; matches: MatchRow[] }[];
};

export type FeaturedMatch = {
  heading: string;
  round: string;
  scheduledAt: string | null;
  note: string | null;
  late: boolean;
  team1: MatchupTeam;
  team2: MatchupTeam;
  standing1: TeamStanding | null;
  standing2: TeamStanding | null;
  link: string[];
};

export type StandingsRow = {
  key: string;
  rank: number;
  name: string;
  coach: string;
  logo?: string;
  link: string[] | null;
  yours: boolean;
  wins: number | null;
  draws: number;
  losses: number | null;
  diff: number | null;
  label: string | null;
  cut: string | null;
};

export type StandingsGroup = {
  id: string;
  label: string;
  total: number;
  rows: StandingsRow[];
};

export type TopPokemon = {
  key: string;
  pokemon: { id: string; name: string };
  team: string;
  link: string[] | null;
  kills: number;
  games: number;
};

export type Viewer = { teamId?: string; teamSlug?: string } | null;

export function seasonStage(info: League.LeagueInfo): SeasonStage {
  if (info.phase === 'completed' || info.completedAt) return 'final';
  if (info.phase === 'matches') return 'season';
  if (info.phase === 'drafting') return 'draft';
  return 'signups';
}

function timeOf(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  const at = new Date(value).getTime();
  return Number.isNaN(at) ? null : at;
}

function shortDay(at: number): string {
  return new Date(at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function signUpIsOpen(info: League.LeagueInfo, now: number): boolean {
  const deadline = timeOf(info.signUpDeadline);
  return !!info.signUpOpen && deadline !== null && now <= deadline;
}

function matchesOf(round: League.ScheduleRound | undefined): League.Matchup[] {
  return round?.stages.flatMap((stage) => stage.matchups) ?? [];
}

function signUpDetail(info: League.LeagueInfo, now: number): string {
  const deadline = timeOf(info.signUpDeadline);
  if (deadline !== null && signUpIsOpen(info, now))
    return `Close in ${formatCountdown(deadline - now)}`;
  return 'Closed';
}

function draftDetail(
  info: League.LeagueInfo,
  stage: SeasonStage,
  now: number,
): string {
  const start = timeOf(info.draftStart);
  const end = timeOf(info.draftEnd);
  if (stage === 'signups') {
    if (start === null) return 'Date not set';
    return start > now
      ? `Starts in ${formatCountdown(start - now)}`
      : 'Starting soon';
  }
  if (stage === 'draft')
    return end !== null && end > now
      ? `Ends in ${formatCountdown(end - now)}`
      : 'Under way';
  return end !== null && end <= now ? `Ended ${shortDay(end)}` : 'Done';
}

function seasonDetail(
  info: League.LeagueInfo,
  stage: SeasonStage,
  schedule: Schedule | null | undefined,
  now: number,
): string {
  const start = timeOf(info.seasonStart);
  if (stage === 'final') {
    const end = timeOf(info.completedAt) ?? timeOf(info.seasonEnd);
    return end === null ? 'Done' : `Ended ${shortDay(end)}`;
  }
  const round = schedule?.rounds[schedule.currentRoundIndex];
  if (stage === 'season' && round) {
    const deadline = timeOf(round.matchDeadline);
    return deadline !== null && deadline > now
      ? `${round.name} ends in ${formatCountdown(deadline - now)}`
      : round.name;
  }
  if (start === null) return 'Date not set';
  return start > now ? `Starts ${shortDay(start)}` : 'Starting soon';
}

export function seasonTrack(
  info: League.LeagueInfo,
  schedule: Schedule | null | undefined,
  now: number,
): TrackStep[] {
  const stage = seasonStage(info);
  const signUpsOpen = signUpIsOpen(info, now);
  const rounds = schedule?.rounds.length ?? 0;
  const index = Math.max(schedule?.currentRoundIndex ?? 0, 0);
  const live = matchesOf(schedule?.rounds[index]);
  const played = live.filter((match) => match.winner).length;
  const progress = index + (live.length ? played / live.length : 0);

  return [
    {
      id: 'signups',
      label: 'Sign-Ups',
      state: stage === 'signups' && signUpsOpen ? 'current' : 'done',
      detail: signUpDetail(info, now),
      segments: 1,
      value: 1,
      max: 1,
    },
    {
      id: 'draft',
      label: 'Draft',
      state:
        stage === 'draft' || (stage === 'signups' && !signUpsOpen)
          ? 'current'
          : stage === 'signups'
            ? 'next'
            : 'done',
      detail: draftDetail(info, stage, now),
      segments: 1,
      value: stage === 'signups' ? 0 : 1,
      max: 1,
    },
    {
      id: 'season',
      label: 'Season',
      state:
        stage === 'season' ? 'current' : stage === 'final' ? 'done' : 'next',
      detail: seasonDetail(info, stage, schedule, now),
      segments: Math.max(rounds, 1),
      value:
        stage === 'final'
          ? Math.max(rounds, 1)
          : stage === 'season'
            ? progress
            : 0,
      max: Math.max(rounds, 1),
    },
  ];
}

function viewerSideOf(
  matchup: League.Matchup,
  viewer: Viewer,
): 'side1' | 'side2' | null {
  const slug = viewer?.teamSlug;
  if (!slug) return null;
  if (matchup.team1.slug === slug) return 'side1';
  return matchup.team2.slug === slug ? 'side2' : null;
}

function matchRow(
  matchup: League.Matchup,
  round: League.ScheduleRound,
  base: string[],
  viewer: Viewer,
): MatchRow {
  const card = scheduleMatchupToCard(matchup, base, round.matchDeadline);
  const versus = orderForViewer(
    matchupCardTeam(card.slots[0]),
    matchupCardTeam(card.slots[1]),
    viewerSideOf(matchup, viewer),
  );
  const known = !card.slots.some((slot) => slot.pending);
  const scheduled = card.when?.exact ? card.when : null;
  const status = card.forfeit
    ? 'Forfeit'
    : card.decided
      ? null
      : card.late && card.when
        ? matchTimeText(card.when, true)
        : scheduled
          ? matchTimeText(scheduled)
          : known
            ? 'Not Scheduled'
            : null;
  return {
    id: card.id,
    label: card.label,
    team1: { ...versus.team1.value, link: null },
    team2: { ...versus.team2.value, link: null },
    yours: versus.participating,
    link: card.viewLink,
    decided: card.decided,
    status,
    tone: card.forfeit ? 'forfeit' : card.late ? 'late' : 'muted',
    replays: card.replays,
  };
}

function roundNote(round: League.ScheduleRound): string {
  const matches = matchesOf(round);
  if (!matches.length) return '';
  const played = matches.filter((match) => match.winner).length;
  if (played === matches.length) return 'All played';
  const deadline = timeOf(round.matchDeadline);
  const count = `${played} of ${matches.length} played`;
  if (deadline === null) return count;
  return `${count}, due ${shortDay(deadline)}`;
}

export function roundViews(
  schedule: Schedule,
  base: string[],
  viewer: Viewer,
): RoundView[] {
  return schedule.rounds.map((round) => ({
    id: round._id,
    name: round.name,
    note: roundNote(round),
    groups: round.stages.map((stage) => ({
      id: stage._id,
      name: stage.name,
      matches: stage.matchups
        .map((matchup) => matchRow(matchup, round, base, viewer))
        .sort((a, b) => Number(b.yours) - Number(a.yours)),
    })),
  }));
}

export function startingRound(schedule: Schedule): number {
  return Math.min(
    Math.max(schedule.currentRoundIndex, 0),
    Math.max(schedule.rounds.length - 1, 0),
  );
}

export function hasResults(schedule: Schedule | null | undefined): boolean {
  return !!schedule?.rounds.some((round) =>
    matchesOf(round).some((match) => match.winner),
  );
}

export function teamStandings(
  response: League.StandingsResponse | null | undefined,
): Map<string, TeamStanding> {
  const ranks = new Map<string, TeamStanding>();
  if (!response) return ranks;
  for (const stage of standingsStages(response))
    stage.table.teams.forEach((team, index) => {
      if (!team.teamSlug || !(team.wins + team.losses + (team.draws ?? 0)))
        return;
      ranks.set(team.teamSlug, {
        rank: index + 1,
        wins: team.wins,
        draws: team.draws ?? 0,
        losses: team.losses,
      });
    });
  return ranks;
}

function bestRanked(
  matches: readonly League.Matchup[],
  ranks: ReadonlyMap<string, TeamStanding>,
): League.Matchup | undefined {
  const weight = (match: League.Matchup) =>
    [match.team1.slug, match.team2.slug].reduce(
      (sum, slug) => sum + (ranks.get(slug ?? '')?.rank ?? UNRANKED),
      0,
    );
  return [...matches].sort((a, b) => weight(a) - weight(b))[0];
}

function pickFeatured(
  round: League.ScheduleRound,
  ranks: ReadonlyMap<string, TeamStanding>,
  viewer: Viewer,
  now: number,
): { matchup: League.Matchup; heading: string } | null {
  const known = matchesOf(round).filter(
    (match) => match.team1.slug && match.team2.slug,
  );
  const open = known.filter((match) => !match.winner);

  const yours = open.find((match) => viewerSideOf(match, viewer));
  if (yours) return { matchup: yours, heading: 'Your Match' };

  const upcoming = open.filter((match) => {
    const at = timeOf(match.scheduledDate);
    return at !== null && at > now - STARTED_GRACE;
  });
  if (upcoming.length) {
    const soonest = Math.min(
      ...upcoming.map((match) => timeOf(match.scheduledDate) ?? Infinity),
    );
    const next = bestRanked(
      upcoming.filter((match) => timeOf(match.scheduledDate) === soonest),
      ranks,
    );
    if (next) return { matchup: next, heading: 'Next Up' };
  }

  const watch = bestRanked(open, ranks);
  if (watch) return { matchup: watch, heading: 'Match to Watch' };

  const result = bestRanked(known, ranks);
  return result ? { matchup: result, heading: 'Latest Result' } : null;
}

function featuredNote(card: MatchupCard): string | null {
  if (card.forfeit) return 'Forfeit';
  if (card.decided) return null;
  if (!card.when) return 'Not scheduled yet';
  if (card.when.exact) return card.late ? 'Late' : null;
  return matchTimeText(card.when, card.late);
}

export function featuredMatch(
  schedule: Schedule,
  ranks: ReadonlyMap<string, TeamStanding>,
  base: string[],
  viewer: Viewer,
  now: number,
): FeaturedMatch | null {
  const round = schedule.rounds[startingRound(schedule)];
  if (!round) return null;
  const picked = pickFeatured(round, ranks, viewer, now);
  if (!picked) return null;

  const { matchup, heading } = picked;
  const card = scheduleMatchupToCard(matchup, base, round.matchDeadline);
  if (!card.viewLink) return null;
  const side = (index: 0 | 1) => {
    const source = index === 0 ? matchup.team1 : matchup.team2;
    return {
      team: {
        ...matchupCardTeam(card.slots[index]),
        link: null,
        pokemon: source.draft,
      } satisfies MatchupTeam,
      standing: ranks.get(source.slug ?? '') ?? null,
    };
  };
  const versus = orderForViewer(
    side(0),
    side(1),
    viewerSideOf(matchup, viewer),
  );
  return {
    heading,
    round: round.name,
    scheduledAt: !card.decided && card.when?.exact ? card.when.date : null,
    note: featuredNote(card),
    late: !card.decided && !!card.late,
    team1: versus.team1.value.team,
    team2: versus.team2.value.team,
    standing1: versus.team1.value.standing,
    standing2: versus.team2.value.standing,
    link: card.viewLink,
  };
}

function isViewer(
  viewer: Viewer,
  team: { id?: string; slug?: string | null },
): boolean {
  if (!viewer) return false;
  return (
    (!!viewer.teamId && viewer.teamId === team.id) ||
    (!!viewer.teamSlug && viewer.teamSlug === team.slug)
  );
}

function rowsPerStage(stages: number): number {
  if (stages <= 1) return STANDINGS_ROWS;
  return stages === 2 ? 5 : 3;
}

export function standingsPreview(
  response: League.StandingsResponse,
  base: string[],
  viewer: Viewer,
): StandingsGroup[] {
  const stages = standingsStages(response);
  const limit = rowsPerStage(stages.length);
  return stages.map((stage) => {
    const cuts = new Map(stage.cuts.map((cut) => [cut.after, cut.label]));
    const rows = stage.table.teams.map(
      (team, index): StandingsRow => ({
        key: team.id,
        rank: index + 1,
        name: team.name,
        coach: team.coach,
        logo: getTeamLogoSrc(team.logo),
        link: team.teamSlug ? [...base, 'teams', team.teamSlug] : null,
        yours: isViewer(viewer, { id: team.id, slug: team.teamSlug }),
        wins: team.wins,
        draws: team.draws ?? 0,
        losses: team.losses,
        diff:
          stage.table.diffMode === 'game' ? team.gameDiff : team.pokemonDiff,
        label: null,
        cut: cuts.get(index + 1) ?? null,
      }),
    );
    return {
      id: stage.id,
      label: stage.label,
      total: rows.length,
      rows: rows.filter((row, index) => index < limit || row.yours),
    };
  });
}

export function finalPreview(
  placements: readonly League.FinalPlacement[],
  base: string[],
  viewer: Viewer,
): StandingsGroup[] {
  const rows = [...placements]
    .sort((a, b) => a.placement - b.placement)
    .map(
      (place): StandingsRow => ({
        key: place.teamSlug,
        rank: place.placement,
        name: place.name,
        coach: place.coach ?? '',
        logo: getTeamLogoSrc(place.logo),
        link: [...base, 'teams', place.teamSlug],
        yours: isViewer(viewer, { slug: place.teamSlug }),
        wins: place.wins,
        draws: place.draws ?? 0,
        losses: place.losses,
        diff: null,
        label: place.label,
        cut: null,
      }),
    );
  return [
    {
      id: 'final',
      label: '',
      total: rows.length,
      rows: rows.filter((row, index) => index < STANDINGS_ROWS || row.yours),
    },
  ];
}

export function topPokemon(
  response: League.StandingsResponse,
  base: string[],
): TopPokemon[] {
  const view = response.views['all'] ?? Object.values(response.views)[0];
  return pokemonRows(view?.pokemonStandings ?? [], false)
    .map((row) => ({
      key: `${row.id}-${row.teamId ?? row.teamName}`,
      pokemon: { id: row.id, name: row.name },
      team: row.teamName,
      link: row.teamSlug ? [...base, 'teams', row.teamSlug] : null,
      kills: row.record.kills,
      games: row.record.brought,
    }))
    .filter((row) => row.kills > 0)
    .sort((a, b) => b.kills - a.kills || a.games - b.games)
    .slice(0, TOP_POKEMON_ROWS);
}

export function recentTrades(
  rounds: readonly { trades: TradeLog[] }[],
): TradeLog[] {
  return rounds
    .flatMap((round) => round.trades)
    .filter((trade) => trade.status === 'APPROVED')
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )
    .slice(0, RECENT_TRADE_ROWS);
}

export type OptionGroups = readonly [
  string,
  readonly { id: string; label?: string; desc?: string }[],
][];

export type PlayRule = { label: string; value: string; detail: string };

function describe(
  groups: OptionGroups,
  id: string,
): Pick<PlayRule, 'value' | 'detail'> {
  const option = groups
    .flatMap(([, options]) => options)
    .find((entry) => entry.id === id);
  return {
    value: option?.label ?? id,
    detail: (option?.desc ?? '').replace(/;\s*/g, ', ').replace(/\.$/, ''),
  };
}

export function playRules(
  info: League.LeagueInfo,
  formats: OptionGroups,
  rulesets: OptionGroups,
): PlayRule[] {
  return [
    { label: 'Format', id: info.format, groups: formats },
    { label: 'Ruleset', id: info.ruleset, groups: rulesets },
  ]
    .filter((rule) => !!rule.id)
    .map(({ label, id, groups }) => ({ label, ...describe(groups, id) }));
}

export type QuickLink = {
  id: string;
  label: string;
  icon: string;
  route: string[] | null;
  href: string | null;
};

const QUICK_LINKS = ['teams', 'drafts', 'tier-list', 'rules', 'power-rankings'];

export function quickLinks(
  info: League.LeagueInfo,
  base: string[],
): QuickLink[] {
  const pages = tournamentLinkGroups({
    base,
    profile: null,
    draftStatus: null,
    canManage: false,
    pools: info.pools ?? [],
  }).flatMap((group) => group.links);
  const links = QUICK_LINKS.flatMap((id): QuickLink[] =>
    pages
      .filter((page) => page.id === id)
      .map(({ label, icon, route }) => ({ id, label, icon, route, href: null })),
  );
  const discord = discordInviteUrl(info.discord);
  if (discord)
    links.push({
      id: 'discord',
      label: 'Discord',
      icon: 'discord',
      route: null,
      href: discord,
    });
  return links;
}
