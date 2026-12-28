import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import type { Hit } from '../calc/damage';

@Component({
  selector: 'pdz-set-hit',
  imports: [IconComponent],
  template: `
    @if (hit(); as hit) {
      <span class="hit__line">
        <span class="hit__range">{{ range(hit) }}</span>
        @if (trend(); as trend) {
          <pdz-icon
            size="xs"
            [name]="trend === 'up' ? 'arrow_upward' : 'arrow_downward'"
            [attr.aria-label]="trend === 'up' ? 'Went up' : 'Went down'"
          />
        }
        @if (spread() || !showMove()) {
          <span class="hit__ko" [class.hit__ko--sure]="hit.kills">{{
            hit.ko
          }}</span>
        }
      </span>
      @if (showMove()) {
        <span class="hit__move">
          @if (!spread()) {
            <span class="hit__ko" [class.hit__ko--sure]="hit.kills">{{
              hit.ko
            }}</span>
          }
          {{ hit.move.name }}
        </span>
      }
    } @else {
      <span class="hit__move">No attack</span>
    }
  `,
  styleUrl: './set-hit.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-tone]': 'tone()',
    '[class.hit--spread]': 'spread()',
    '[class.hit--incoming]': 'incoming()',
  },
})
export class SetHitComponent {
  readonly hit = input.required<Hit | null>();
  readonly previous = input<Hit | null | undefined>(undefined);
  readonly incoming = input(false, { transform: booleanAttribute });
  readonly showMove = input(true);
  readonly spread = input(false, { transform: booleanAttribute });

  protected readonly trend = computed(() => {
    const now = this.hit();
    const before = this.previous();
    if (before === undefined || (!now && !before)) return null;
    const change = (now?.average ?? 0) - (before?.average ?? 0);
    if (Math.abs(change) < 0.05) return null;
    return change > 0 ? 'up' : 'down';
  });

  protected readonly tone = computed(() => {
    const trend = this.trend();
    if (!trend) return null;
    return (trend === 'up') === this.incoming() ? 'worse' : 'better';
  });

  protected range(hit: Hit): string {
    if (hit.max === 0) return '0%';
    return `${Math.round(hit.min)}–${Math.round(hit.max)}%`;
  }
}
