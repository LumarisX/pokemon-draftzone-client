import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { gradeColor, gradeLabel } from './grade';

export type GradeSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'pdz-grade',
  template: `{{ label() }}`,
  styleUrl: './grade.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pdz-grade',
    '[attr.data-size]': 'size()',
    '[attr.data-empty]': 'empty() || null',
    '[style.--pdz-grade-fill]': 'fill()',
  },
})
export class GradeComponent {
  readonly value = input<number | null | undefined>(null);
  readonly size = input<GradeSize>('md');

  protected readonly empty = computed(
    () => this.value() === null || this.value() === undefined,
  );
  protected readonly label = computed(() => gradeLabel(this.value()));
  protected readonly fill = computed(() => gradeColor(this.value()));
}
