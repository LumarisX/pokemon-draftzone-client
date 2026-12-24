import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';

export interface BreakdownRow {
  label: string;
  count: number;
  share?: number;
  note?: string | null;
}

@Component({
  selector: 'pdz-admin-breakdown',
  imports: [DecimalPipe, MeterComponent],
  template: `
    @for (row of rows(); track row.label) {
      <div class="row">
        <span class="row__label">{{ row.label }}</span>
        <span class="row__value">
          {{ row.count | number }}
          @if (row.share !== undefined) {
            <span class="row__muted">{{ row.share }}%</span>
          }
        </span>
        <pdz-meter
          class="row__meter"
          tone="primary"
          size="sm"
          [value]="row.count"
          [max]="max()"
          [label]="row.label"
        />
        @if (row.note) {
          <span class="row__note">{{ row.note }}</span>
        }
      </div>
    } @empty {
      <p class="row__note">Nothing to count yet.</p>
    }
  `,
  styleUrl: './breakdown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BreakdownComponent {
  readonly rows = input.required<BreakdownRow[]>();

  protected readonly max = computed(() =>
    Math.max(1, ...this.rows().map((row) => row.count)),
  );
}
