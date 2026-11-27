import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import {
  StatTableEntry,
  StatTableKey,
  statTableColor,
  statTableText,
  statTableValue,
} from './stat-table';
import { StatTableComponent } from './stat-table.component';

@Component({
  selector: 'pdz-stat-table-row',
  templateUrl: './stat-table-row.component.html',
  styleUrl: './stat-table-row.component.scss',
  imports: [PokemonTypeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-clickable]': 'clickable()',
    '[class.is-selected]': 'selected()',
    '(click)': 'onClick($event)',
  },
})
export class StatTableRowComponent {
  readonly table = inject(StatTableComponent);

  readonly entry = input.required<StatTableEntry>();
  readonly clickable = input(false, { transform: booleanAttribute });
  readonly selected = input(false, { transform: booleanAttribute });

  readonly activated = output<void>();

  text(key: StatTableKey): string | number | undefined {
    return statTableText(key, statTableValue(this.entry(), key));
  }

  color(key: StatTableKey): string | undefined {
    return statTableColor(
      key,
      statTableValue(this.entry(), key),
      this.table.neutral(),
    );
  }

  onClick(event: MouseEvent): void {
    if (!this.clickable()) return;
    const target = event.target as Element | null;
    if (target?.closest('.stat-table-row__cell--lead')) return;
    this.activated.emit();
  }
}
