import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core';
import { pickOrderDiagram } from './pick-order';
import { OrderProgression } from './settings-schema';

@Component({
  selector: 'pdz-pick-order-diagram',
  template: `
    @let order = diagram();
    <svg
      class="order"
      aria-hidden="true"
      [attr.viewBox]="'0 0 ' + order.width + ' ' + order.height"
      [attr.width]="fill() ? null : order.width"
      [attr.height]="fill() ? null : order.height"
    >
      @for (team of order.teams; track $index) {
        <g class="order__team" [class.order__team--shown]="team.shown">
          <path [attr.d]="team.path" />
          @for (pick of team.picks; track $index) {
            <circle
              [attr.r]="team.shown ? 3.5 : 2"
              [attr.cx]="pick.x"
              [attr.cy]="pick.y"
            />
          }
        </g>
      }
    </svg>
  `,
  styleUrl: './pick-order-diagram.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickOrderDiagramComponent {
  readonly progression = input.required<OrderProgression>();
  readonly fill = input(false, { transform: booleanAttribute });

  protected readonly diagram = computed(() =>
    pickOrderDiagram(this.progression()),
  );
}
