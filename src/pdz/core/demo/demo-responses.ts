const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
const CLOCK_KEYS = new Set(['skipTime']);

export type DemoFile = {
  recordedAt: string;
  responses: Record<string, unknown>;
  files?: Record<string, string>;
};

type LogEntry = {
  seq: number;
  summary?: string;
  actorName?: string | null;
  tags?: string[];
};

export function daysSince(recordedAt: string, now: number): number {
  const days = Math.floor((now - Date.parse(recordedAt)) / DAY_MS);
  return Math.max(0, days) * DAY_MS;
}

export function freshDates(
  value: unknown,
  recordedAt: string,
  now: number,
): unknown {
  const byDays = daysSince(recordedAt, now);
  const byClock = now - Date.parse(recordedAt);
  const move = (item: unknown, key: string): unknown => {
    if (typeof item === 'string')
      return ISO_DATE.test(item)
        ? new Date(
            Date.parse(item) + (CLOCK_KEYS.has(key) ? byClock : byDays),
          ).toISOString()
        : item;
    if (Array.isArray(item)) return item.map((entry) => move(entry, key));
    if (item && typeof item === 'object')
      return Object.fromEntries(
        Object.entries(item).map(([name, entry]) => [name, move(entry, name)]),
      );
    return item;
  };
  return move(value, '');
}

export function filterLog(
  page: unknown,
  params: { tags?: string | null; q?: string | null },
): unknown {
  const { entries, ...rest } = page as { entries: LogEntry[] };
  const tags = params.tags?.split(',').filter(Boolean) ?? [];
  const words = params.q?.trim().toLowerCase();
  return {
    ...rest,
    entries: entries.filter(
      (entry) =>
        (!tags.length || entry.tags?.some((tag) => tags.includes(tag))) &&
        (!words ||
          `${entry.summary ?? ''} ${entry.actorName ?? ''}`
            .toLowerCase()
            .includes(words)),
    ),
  };
}
