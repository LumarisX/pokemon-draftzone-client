import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface AdminStat {
  label: string;
  value: number;
  hint: string;
}

@Component({
  selector: 'pdz-admin-stats',
  imports: [DecimalPipe],
  template: `
    @for (stat of stats(); track $index) {
      <div class="stat">
        <span class="stat__value">{{ stat.value | number }}</span>
        <span class="stat__label">{{ stat.label }}</span>
        <span class="stat__hint">{{ stat.hint }}</span>
      </div>
    }
  `,
  styleUrl: './admin-stats.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminStatsComponent {
  readonly stats = input.required<AdminStat[]>();
}
