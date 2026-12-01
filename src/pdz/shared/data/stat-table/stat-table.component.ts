import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { SCORES } from '@pdz/shared/data';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { STAT_TABLE_COLUMNS, StatTableSort } from './stat-table';

@Component({
  selector: 'pdz-stat-table',
  templateUrl: './stat-table.component.html',
  styleUrl: './stat-table.component.scss',
  imports: [IconComponent, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.stat-table--collapse]': "fit() === 'collapse'",
    '[class.stat-table--trail]': '!!trailLabel()',
  },
})
export class StatTableComponent {
  readonly sort = input<StatTableSort | null>(null);
  readonly neutral = input(80);
  readonly lead = input(false, { transform: booleanAttribute });
  readonly trailLabel = input<string | null>(null);
  readonly trailSort = input<string | null>(null);
  readonly fit = input<'scroll' | 'collapse'>('scroll');

  readonly sortChange = output<string>();

  readonly columns = STAT_TABLE_COLUMNS;

  readonly scoreCount = SCORES.length;

  readonly identitySpan = computed(() => (this.lead() ? 4 : 3));

  readonly template = computed(() =>
    [
      this.lead() ? 'var(--stat-table-lead)' : null,
      'var(--stat-table-sprite)',
      'var(--stat-table-name)',
      'var(--stat-table-abilities)',
      'repeat(6, var(--stat-table-stat))',
      'var(--stat-table-bst)',
      'var(--stat-table-spacer)',
      `repeat(${SCORES.length}, var(--stat-table-score))`,
      this.trailLabel() ? 'var(--stat-table-trail)' : null,
    ]
      .filter(Boolean)
      .join(' '),
  );

  isSorted(key: string | null): boolean {
    return key !== null && this.sort()?.active === key;
  }

  sortBy(key: string | null): void {
    if (key !== null) this.sortChange.emit(key);
  }
}
