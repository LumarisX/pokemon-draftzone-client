const DAY_MS = 24 * 60 * 60 * 1000;

export const ASK_WINDOW_DAYS = 60;
export const ASK_LATER_DAYS = 30;

export function askIsDue(
  completedAt: string | Date | null | undefined,
  askAfter: string | null | undefined,
  now: number,
): boolean {
  if (!completedAt) return false;
  const ended = new Date(completedAt).getTime();
  if (!(now - ended <= ASK_WINDOW_DAYS * DAY_MS)) return false;
  return !askAfter || !(new Date(askAfter).getTime() > now);
}

export function askAgainAfter(days: number, now: number): string {
  return new Date(now + days * DAY_MS).toISOString();
}
