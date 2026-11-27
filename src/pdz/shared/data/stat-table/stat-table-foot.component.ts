import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  isScoreKey,
  StatTableKey,
  StatTableStats,
  statTableColor,
  statTableText,
  statTableValue,
} from './stat-table';
import { StatTableComponent } from './stat-table.component';

type AggregateKey = 'mean' | 'median' | 'max';

type AggregateCell = { text: string | number | undefined; color?: string };

const AGGREGATES: { key: AggregateKey; label: string }[] = [
  { key: 'mean', label: 'Average' },
  { key: 'median', label: 'Median' },
  { key: 'max', label: 'Max' },
];

@Component({
  selector: 'pdz-stat-table-foot',
  templateUrl: './stat-table-foot.component.html',
  styleUrl: './stat-table-foot.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatTableFootComponent {
  readonly table = inject(StatTableComponent);

  readonly entries = input.required<readonly StatTableStats[]>();

  readonly aggregates = AGGREGATES;

  readonly cells = computed(() => {
    const entries = this.entries();
    const neutral = this.table.neutral();
    return new Map<StatTableKey, AggregateCell[]>(
      this.table.columns.map((col) => [
        col.key,
        AGGREGATES.map((row) => {
          const value = aggregate(entries, row.key, col.key);
          return {
            text: statTableText(col.key, value),
            color: statTableColor(col.key, value, neutral),
          };
        }),
      ]),
    );
  });
}

function aggregate(
  entries: readonly StatTableStats[],
  row: AggregateKey,
  key: StatTableKey,
): number | undefined {
  const values = entries
    .map((entry) => statTableValue(entry, key))
    .filter((value): value is number => value !== undefined);
  if (!values.length) return undefined;

  const round = isScoreKey(key) ? (value: number) => value : Math.round;
  switch (row) {
    case 'mean':
      return round(values.reduce((sum, value) => sum + value, 0) / values.length);
    case 'median': {
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0
        ? round((sorted[mid - 1] + sorted[mid]) / 2)
        : sorted[mid];
    }
    case 'max':
      return Math.max(...values);
  }
}
