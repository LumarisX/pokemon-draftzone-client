import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import {
  STAT_TABLE_COLUMNS,
  StatTableColumn,
  StatTableStats,
  statTableColor,
  statTableText,
  statTableValue,
} from './stat-table';

type StripCell = StatTableColumn & {
  text: string | number | undefined;
  color: string | undefined;
};

@Component({
  selector: 'pdz-stat-strip',
  imports: [IconComponent, TooltipDirective],
  templateUrl: './stat-strip.component.html',
  styleUrl: './stat-strip.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.stat-strip-fill]': 'fill()' },
})
export class StatStripComponent {
  readonly stats = input.required<StatTableStats>();
  readonly group = input<'base' | 'scores'>('base');
  readonly neutral = input(80);
  readonly fill = input(false, { transform: booleanAttribute });

  readonly heading = computed(() =>
    this.group() === 'base' ? 'Stats' : 'Scores',
  );

  readonly cells = computed<StripCell[]>(() => {
    const scores = this.group() === 'scores';
    return STAT_TABLE_COLUMNS.filter((col) => col.score === scores).map(
      (col) => {
        const value = statTableValue(this.stats(), col.key);
        return {
          ...col,
          text: statTableText(col.key, value),
          color: statTableColor(col.key, value, this.neutral()),
        };
      },
    );
  });
}
