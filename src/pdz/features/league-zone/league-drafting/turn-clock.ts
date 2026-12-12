import { League } from '@pdz/features/league-zone/league.interface';

type Span = { start: number; end: number };

function spans(pauses: readonly League.ClockInterval[] | undefined): Span[] {
  return (pauses ?? [])
    .map(({ start, end }) => ({
      start: new Date(start).getTime(),
      end: new Date(end).getTime(),
    }))
    .sort((a, b) => a.start - b.start);
}

export function activeMsLeft(
  now: number,
  deadline: number,
  pauses: readonly League.ClockInterval[] | undefined,
): number {
  if (deadline <= now) return 0;
  let paused = 0;
  for (const { start, end } of spans(pauses)) {
    const from = Math.max(start, now);
    const to = Math.min(end, deadline);
    if (to > from) paused += to - from;
  }
  return Math.max(0, deadline - now - paused);
}

export function liveBankSeconds(
  bankSeconds: number,
  pick:
    | {
        skipTime?: Date | string;
        turnLength?: number;
        pauses?: readonly League.ClockInterval[];
      }
    | undefined,
  now: number,
): number {
  if (!pick?.skipTime || !pick.turnLength) return bankSeconds;
  const left =
    activeMsLeft(now, new Date(pick.skipTime).getTime(), pick.pauses) / 1000;
  return Math.max(0, Math.round(bankSeconds - (pick.turnLength - left)));
}

export function pausedUntil(
  now: number,
  pauses: readonly League.ClockInterval[] | undefined,
): number | null {
  const current = spans(pauses).find(
    ({ start, end }) => start <= now && end > now,
  );
  return current ? current.end : null;
}

export function wallTimeBefore(
  deadline: number,
  activeMs: number,
  pauses: readonly League.ClockInterval[] | undefined,
): number {
  let remaining = activeMs;
  let cursor = deadline;
  for (const { start, end } of spans(pauses).reverse()) {
    if (start >= cursor) continue;
    const run = cursor - Math.min(end, cursor);
    if (run >= remaining) return cursor - remaining;
    remaining -= run;
    cursor = start;
  }
  return cursor - remaining;
}
