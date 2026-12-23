import { ScheduleDraft, ScheduleRound } from './schedule.model';

export const DEFAULT_ROUND_DAYS = 7;
export const MAX_ROUND_DAYS = 90;

function wallClock(date: Date): number {
  return Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
  );
}

export function addDays(iso: string, days: number): string {
  const date = new Date(iso);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function shiftDeadline(iso: string, from: string, to: string): string {
  const moved = new Date(
    wallClock(new Date(iso)) +
      wallClock(new Date(to)) -
      wallClock(new Date(from)),
  );
  return new Date(
    moved.getUTCFullYear(),
    moved.getUTCMonth(),
    moved.getUTCDate(),
    moved.getUTCHours(),
    moved.getUTCMinutes(),
  ).toISOString();
}

export function suggestedDeadline(
  rounds: readonly ScheduleRound[],
  start: number,
  days: number,
): string | null {
  for (let index = Math.min(start, rounds.length) - 1; index >= 0; index--) {
    const deadline = rounds[index].matchDeadline;
    if (deadline) return addDays(deadline, days * (start - index));
  }
  return null;
}

export function paceDeadlines(
  rounds: readonly ScheduleRound[],
  start: number,
  count: number,
  first: string | null,
  days: number,
): Map<number, string> {
  const filled = new Map<number, string>();
  let last: string | null = null;
  for (let index = start; index < start + count; index++) {
    const existing = rounds[index]?.matchDeadline;
    if (existing) {
      last = existing;
      continue;
    }
    const next: string | null = last
      ? addDays(last, days)
      : index === start
        ? first
        : null;
    if (!next) continue;
    filled.set(index, next);
    last = next;
  }
  return filled;
}

export function applyDeadlines(
  draft: ScheduleDraft,
  deadlines: ReadonlyMap<number, string>,
): ScheduleDraft {
  if (!deadlines.size) return draft;
  return {
    ...draft,
    rounds: draft.rounds.map((round, index) => {
      const matchDeadline = deadlines.get(index);
      return matchDeadline && !round.matchDeadline
        ? { ...round, matchDeadline }
        : round;
    }),
  };
}

export function hasDeadline(round: ScheduleRound): boolean {
  return !!round.matchDeadline || !!round.tradeDeadline;
}

export function moveLaterDeadlines(
  rounds: readonly ScheduleRound[],
  after: number,
  from: string,
  to: string,
): ScheduleRound[] {
  return rounds.map((round, index) =>
    index <= after || !hasDeadline(round)
      ? round
      : {
          ...round,
          matchDeadline: round.matchDeadline
            ? shiftDeadline(round.matchDeadline, from, to)
            : round.matchDeadline,
          tradeDeadline: round.tradeDeadline
            ? shiftDeadline(round.tradeDeadline, from, to)
            : round.tradeDeadline,
        },
  );
}
