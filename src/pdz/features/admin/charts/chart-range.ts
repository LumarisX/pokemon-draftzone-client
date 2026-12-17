import { BucketCount, BucketUnit } from '../admin.service';

export type RangePreset = '30d' | '90d' | '6m' | '1y' | 'all' | 'custom';

export interface RangeOption {
  value: Exclude<RangePreset, 'custom'>;
  label: string;
}

export const RANGE_PRESETS: RangeOption[] = [
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: '6m', label: '6M' },
  { value: '1y', label: '1Y' },
  { value: 'all', label: 'All' },
];

export const BUCKETS: BucketUnit[] = ['day', 'week', 'month'];

export const BUCKET_LABELS: Record<BucketUnit, string> = {
  day: 'Day',
  week: 'Week',
  month: 'Month',
};

const DAY_MS = 24 * 60 * 60 * 1000;

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function presetStart(preset: RangePreset, today: Date): string {
  const start = new Date(today);
  if (preset === '30d') start.setUTCDate(start.getUTCDate() - 30);
  else if (preset === '90d') start.setUTCDate(start.getUTCDate() - 90);
  else if (preset === '6m') start.setUTCMonth(start.getUTCMonth() - 6);
  else if (preset === '1y') start.setUTCFullYear(start.getUTCFullYear() - 1);
  return isoDay(start);
}

function bucketEnd(start: Date, bucket: BucketUnit): number {
  const end = new Date(start);
  if (bucket === 'day') end.setUTCDate(end.getUTCDate() + 1);
  else if (bucket === 'week') end.setUTCDate(end.getUTCDate() + 7);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  return end.getTime();
}

export function inRange(
  from: string,
  to: string,
  bucket: BucketUnit,
): (point: BucketCount) => boolean {
  const fromMs = from ? new Date(from).getTime() : -Infinity;
  const toMs = to ? new Date(to).getTime() + DAY_MS : Infinity;
  return (point) => {
    const start = new Date(point.date);
    return start.getTime() < toMs && bucketEnd(start, bucket) > fromMs;
  };
}

export function total(points: BucketCount[]): number {
  return points.reduce((sum, p) => sum + p.count, 0);
}
