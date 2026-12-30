import { TierListChange } from '@pdz/features/tier-lists/tier-list.model';
import {
  AffectedPick,
  SettingChange,
  TournamentLogEntry,
} from './tournament-log.service';

export const SHOWN_CHANGES = 5;

export type LogRow = {
  field: string;
  label: string;
  before?: string;
  after: string;
};

export type LogItem = {
  seq: number;
  at: string;
  who: string;
  place: string;
  event: string | null;
  audience: string | null;
  reason?: string;
  rows: LogRow[];
  tierListId: string | null;
  tierChanges: TierListChange[];
  affectedPicks: AffectedPick[];
  requirementsCleared: string[];
};

export type LogDay = { day: string; items: LogItem[] };

type TierRequirement = { tier: string; required: number; max: number | null };

const isRequirement = (value: unknown): value is TierRequirement =>
  !!value && typeof value === 'object' && 'tier' in value;

export function describeValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'None';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))
    return new Date(value).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  if (Array.isArray(value))
    return value.length ? value.map(describeValue).join(', ') : 'None';
  if (isRequirement(value))
    return `${value.tier}: ${value.required}${
      value.max === null ? '' : ` (max ${value.max})`
    }`;
  if (typeof value === 'object')
    return Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => `${key} ${describeValue(entry)}`)
      .join(', ');
  return String(value);
}

function toRow(change: SettingChange): LogRow {
  const { field, label, before, after } = change;
  if (before === undefined && after === undefined)
    return { field, label, after: 'Edited' };
  return {
    field,
    label,
    ...(before === undefined || before === null
      ? {}
      : { before: describeValue(before) }),
    after: describeValue(after),
  };
}

function audienceLabel(entry: TournamentLogEntry): string | null {
  if (entry.audience === 'organizer') return 'Organizers Only';
  if (entry.audience === 'coach') return 'Coaches Only';
  return null;
}

export function toLogItem(entry: TournamentLogEntry): LogItem {
  const { target, details } = entry;
  const isTierList = entry.type.startsWith('tier-list.');
  const rows = isTierList
    ? []
    : ((details?.changes ?? []) as SettingChange[]).map(toRow);
  const hasFacts = !!target?.name && (!!entry.event || rows.length > 0);
  return {
    seq: entry.seq,
    at: entry.at,
    who: entry.actorName ?? 'An organizer',
    place: hasFacts ? target.name! : entry.summary,
    event: hasFacts ? (entry.event ?? null) : null,
    audience: audienceLabel(entry),
    reason: entry.reason,
    rows,
    tierListId: target?.kind === 'tier-list' ? (target.id ?? null) : null,
    tierChanges: isTierList
      ? ((details?.changes ?? []) as TierListChange[])
      : [],
    affectedPicks: details?.affectedPicks ?? [],
    requirementsCleared: details?.requirementsCleared ?? [],
  };
}

export function byDay(
  items: LogItem[],
  now: Date = new Date(),
): LogDay[] {
  const days: LogDay[] = [];
  for (const item of items) {
    const at = new Date(item.at);
    const day = at.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    });
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(item);
    else days.push({ day, items: [item] });
  }
  return days;
}
