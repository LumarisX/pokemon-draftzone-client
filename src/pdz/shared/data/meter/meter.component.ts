import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';

export type MeterTone =
  | 'primary'
  | 'secondary'
  | 'neutral'
  | 'warning'
  | 'danger';
export type MeterSize = 'sm' | 'md';
export type MeterPart = { value: number; soft?: boolean };

@Component({
  selector: 'pdz-meter',
  template: `
    @if (parts(); as shares) {
      <span
        class="pdz-meter__track pdz-meter__track--parts"
        (pointerleave)="partHover.emit(null)"
      >
        @for (part of shares; track $index) {
          <span
            class="pdz-meter__part"
            [class.pdz-meter__part--soft]="part.soft"
            [class.pdz-meter__part--active]="activePart() === $index"
            [style.width.%]="partWidths()[$index]"
            (pointerenter)="partHover.emit($index)"
          ></span>
        }
      </span>
    } @else {
      @for (fill of fills(); track $index) {
        <span class="pdz-meter__track">
          <span class="pdz-meter__fill" [style.width.%]="fill"></span>
        </span>
      }
    }
  `,
  styleUrl: './meter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pdz-meter',
    role: 'progressbar',
    'aria-valuemin': '0',
    '[attr.aria-valuemax]': 'max()',
    '[attr.aria-valuenow]': 'clamped()',
    '[attr.aria-label]': 'label() || null',
    '[attr.data-tone]': 'tone()',
    '[attr.data-size]': 'size()',
  },
})
export class MeterComponent {
  readonly value = input(0);
  readonly max = input(100);
  readonly segments = input(1);
  readonly parts = input<readonly MeterPart[] | null>(null);
  readonly activePart = input<number | null>(null);
  readonly label = input<string>();
  readonly tone = input<MeterTone>('secondary');
  readonly size = input<MeterSize>('md');

  readonly partHover = output<number | null>();

  protected readonly clamped = computed(() =>
    Math.min(Math.max(this.value(), 0), Math.max(this.max(), 0)),
  );

  protected readonly partWidths = computed(() => {
    const values = (this.parts() ?? []).map((part) => Math.max(part.value, 0));
    const total = values.reduce((sum, value) => sum + value, 0);
    const scale = Math.max(this.max(), total);
    return values.map((value) => (scale > 0 ? (value / scale) * 100 : 0));
  });

  protected readonly fills = computed(() => {
    const max = this.max();
    const count = Math.max(Math.floor(this.segments()), 1);
    if (max <= 0) return Array<number>(count).fill(0);
    const share = max / count;
    return Array.from({ length: count }, (_, index) => {
      const inSegment = this.clamped() - index * share;
      return Math.min(Math.max(inSegment / share, 0), 1) * 100;
    });
  });
}
