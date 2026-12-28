import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { type Hit, trendOf } from '@pdz/features/teambuilder/calc/damage';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';

@Component({
  selector: 'pdz-prep-trend',
  imports: [IconComponent],
  template: `
    @if (trend(); as trend) {
      <pdz-icon
        size="xs"
        [name]="trend === 'up' ? 'arrow_upward' : 'arrow_downward'"
        [attr.aria-label]="trend === 'up' ? 'Went up' : 'Went down'"
      />
    }
  `,
  styleUrl: './prep-trend.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
})
export class PrepTrendComponent {
  readonly now = input.required<Hit | null>();
  readonly before = input.required<Hit | null>();
  readonly incoming = input(false, { transform: booleanAttribute });

  protected readonly trend = computed(() => trendOf(this.now(), this.before()));
  protected readonly tone = computed(() => {
    const trend = this.trend();
    if (!trend) return null;
    return (trend === 'up') === this.incoming() ? 'worse' : 'better';
  });
}
