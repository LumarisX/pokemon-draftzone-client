import { League } from '@pdz/features/league-zone/league.interface';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import {
  formatDeadline,
  plural,
} from '@pdz/features/league-zone/schedule/schedule-format';
import {
  MatchupResult,
  MatchupTeam,
} from '@pdz/shared/data/matchup/matchup.component';
import { formatMatchTime } from '@pdz/shared/time/timezone';

export type ResultState = 'report' | 'missing' | 'recorded' | 'walkover';

type SideKey = 'side1' | 'side2';

export interface ResultRow {
  slug: string;
  label: string;
  stage: string | null;
  roundIndex: number;
  roundName: string;
  deadline: string | null;
  ownDeadline: boolean;
  late: boolean;
  withOpponent: boolean;
  disputed: boolean;
  state: ResultState;
  outcome: string | null;
  meta: string;
  team1: MatchupTeam;
  team2: MatchupTeam;
  playable: boolean;
  matchup: League.Matchup;
}

export interface ResultRound {
  id: string;
  index: number;
  name: string;
  deadline: string | null;
  rows: ResultRow[];
  finished: number;
}

export interface ResultGroup {
  id: string;
  heading: string;
  detail: string | null;
  rows: ResultRow[];
}

function isRecorded(matchup: League.Matchup): boolean {
  return (
    !!matchup.winner ||
    (matchup.team1.score ?? 0) > 0 ||
    (matchup.team2.score ?? 0) > 0 ||
    matchup.matches.some((match) => match.link?.trim())
  );
}

function stateOf(matchup: League.Matchup): ResultState {
  if (matchup.status === 'pending' && matchup.report) return 'report';
  if (matchup.walkover) return 'walkover';
  return isRecorded(matchup) ? 'recorded' : 'missing';
}

function resultFor(
  winner: string | null | undefined,
  key: SideKey,
): MatchupResult | null {
  if (!winner) return null;
  if (winner === 'draw') return 'draw';
  if (winner === 'dffl') return 'loss';
  return winner.startsWith(key) ? 'win' : 'loss';
}

function outcomeOf(matchup: League.Matchup, state: ResultState): string | null {
  if (state === 'missing') return null;
  if (state === 'report') return matchup.report?.forfeit ? 'Forfeit' : null;
  if (state === 'walkover') return 'Walkover';
  switch (matchup.winner) {
    case 'side1ffw':
    case 'side2ffw':
      return 'Forfeit';
    case 'dffl':
      return 'Double Forfeit';
    case 'draw':
      return 'Draw';
    default:
      return null;
  }
}

function toRow(
  matchup: League.Matchup,
  round: League.ScheduleRound,
  roundIndex: number,
  stageName: string | null,
  sharedRound: boolean,
): ResultRow {
  const state = stateOf(matchup);
  const report = state === 'report' ? matchup.report : undefined;
  const winner =
    matchup.walkover === 'void'
      ? 'dffl'
      : report
        ? (report.winner ?? (report.forfeit ? 'dffl' : null))
        : matchup.walkover || matchup.winner;

  const side = (key: SideKey): MatchupTeam => {
    const team = key === 'side1' ? matchup.team1 : matchup.team2;
    const reported =
      key === 'side1' ? report?.score.team1 : report?.score.team2;
    return {
      name: team.name,
      logo: getTeamLogoSrc(team.logo),
      coach: team.coach || null,
      pending: !team.id,
      score: report
        ? (reported ?? 0)
        : state === 'recorded'
          ? (team.score ?? 0)
          : null,
      result: resultFor(winner, key),
    };
  };

  const label = matchup.label ?? 'Match';
  const outcome = outcomeOf(matchup, state);
  const when =
    state === 'missing' && matchup.scheduledDate
      ? formatMatchTime(matchup.scheduledDate, true)
      : null;

  return {
    slug: matchup.slug,
    label,
    stage: stageName,
    roundIndex,
    roundName: round.name,
    deadline: matchup.deadline ?? round.matchDeadline ?? null,
    ownDeadline: !!matchup.ownDeadline,
    late: !!matchup.late,
    withOpponent: report?.reviewer === 'opponent',
    disputed: !!report?.dispute,
    state,
    outcome,
    meta: [
      sharedRound ? stageName : null,
      label,
      outcome ?? when,
      matchup.ownDeadline && state === 'missing'
        ? `Due ${formatDeadline(matchup.deadline)}`
        : null,
      matchup.late ? 'Late' : null,
      !report
        ? null
        : report.dispute
          ? 'Disputed'
          : report.reviewer === 'opponent'
            ? 'With opponent'
            : 'Needs review',
    ]
      .filter(Boolean)
      .join(' · '),
    team1: side('side1'),
    team2: side('side2'),
    playable: !!matchup.team1.id && !!matchup.team2.id,
    matchup,
  };
}

export function toResultRounds(
  schedule: readonly League.ScheduleRound[],
): ResultRound[] {
  const manyStages =
    new Set(schedule.flatMap((round) => round.stages.map((s) => s._id))).size >
    1;
  return schedule.map((round, index) => {
    const rows = round.stages.flatMap((stage) =>
      stage.matchups.map((matchup) =>
        toRow(
          matchup,
          round,
          index,
          manyStages ? stage.name : null,
          round.stages.length > 1,
        ),
      ),
    );
    return {
      id: round._id,
      index,
      name: round.name,
      deadline: round.matchDeadline ?? null,
      rows,
      finished: rows.filter(isFinished).length,
    };
  });
}

export function isFinished(row: ResultRow): boolean {
  return row.state === 'recorded' || row.state === 'walkover';
}

export function activeRoundIndex(
  rounds: readonly ResultRound[],
  currentRoundIndex: number,
): number {
  if (rounds[currentRoundIndex]) return currentRoundIndex;
  const open = rounds.findIndex((round) => round.finished < round.rows.length);
  return open === -1 ? rounds.length - 1 : open;
}

function isPast(iso: string | null | undefined, now: number): boolean {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return !Number.isNaN(time) && time < now;
}

function dueLabel(deadline: string | null, now: number): string | null {
  const date = formatDeadline(deadline);
  if (!date) return null;
  return isPast(deadline, now) ? `was due ${date}` : `due ${date}`;
}

function roundGroup(
  round: ResultRound,
  rows: ResultRow[],
  count: string | null,
  now: number,
): ResultGroup {
  return {
    id: round.id,
    heading: round.name,
    detail:
      [count, dueLabel(round.deadline, now)].filter(Boolean).join(', ') || null,
    rows,
  };
}

export function todoGroups(
  rounds: readonly ResultRound[],
  activeIndex: number,
  now: number,
): ResultGroup[] {
  const reports = rounds
    .flatMap((round) => round.rows)
    .filter((row) => row.state === 'report' && !row.withOpponent)
    .sort((a, b) => submittedAt(a) - submittedAt(b))
    .map((row) => ({
      ...row,
      meta: [
        row.roundName,
        row.label,
        row.outcome,
        row.disputed ? 'Disputed' : null,
      ]
        .filter(Boolean)
        .join(' · '),
    }));

  const missing = rounds.flatMap((round) => {
    const roundIsDue =
      round.index <= activeIndex || isPast(round.deadline, now);
    const rows = round.rows.filter(
      (row) =>
        row.state === 'missing' &&
        ((row.ownDeadline ? isPast(row.deadline, now) : roundIsDue) ||
          isPast(row.matchup.scheduledDate, now)),
    );
    return rows.length
      ? [roundGroup(round, rows, `${rows.length} missing`, now)]
      : [];
  });

  return [
    ...(reports.length
      ? [
          {
            id: 'reports',
            heading: 'Reports to Review',
            detail: String(reports.length),
            rows: reports,
          },
        ]
      : []),
    ...missing,
  ];
}

function submittedAt(row: ResultRow): number {
  return new Date(row.matchup.report?.submittedAt ?? 0).getTime() || 0;
}

export function weekGroups(round: ResultRound, now: number): ResultGroup[] {
  return round.rows.length ? [roundGroup(round, round.rows, null, now)] : [];
}

export function searchGroups(
  rounds: readonly ResultRound[],
  query: string,
  now: number,
): ResultGroup[] {
  const needle = query.trim().toLowerCase();
  return rounds.flatMap((round) => {
    const rows = round.rows.filter((row) =>
      [row.team1, row.team2].some((team) =>
        `${team.name} ${team.coach ?? ''}`.toLowerCase().includes(needle),
      ),
    );
    return rows.length ? [roundGroup(round, rows, null, now)] : [];
  });
}

export function weekProgress(round: ResultRound): string {
  return round.rows.length
    ? `${round.finished} of ${plural(round.rows.length, 'result')} in`
    : 'No matches';
}

export function nextSlug(
  groups: readonly ResultGroup[],
  slug: string,
): string | null {
  const rows = groups.flatMap((group) => group.rows);
  const index = rows.findIndex((row) => row.slug === slug);
  const rest = rows.filter((row) => row.slug !== slug);
  if (index === -1) return rest[0]?.slug ?? null;
  return (rest[index] ?? rest[0])?.slug ?? null;
}
