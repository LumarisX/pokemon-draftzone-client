import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { nearestIndex } from '../calc/notches';

@Component({
  selector: 'pdz-step-track',
  template: `
    <div
      class="track__body"
      [style.width.px]="size().pitch * cells().length || null"
      [style.margin-inline-start.px]="size().start"
    >
      <div class="track__cells" aria-hidden="true">
        @for (cell of cells(); track cell; let at = $index) {
          <span
            class="track__cell"
            [style.left.px]="at * size().pitch"
            [style.width.px]="size().block"
            [class.track__cell--mark]="markedTotals().has(cell)"
            [class.track__cell--on]="cell <= value()"
            [class.track__cell--iv]="cell <= value() && cell <= fromIvs()"
            [class.track__cell--beyond]="cell > value() && cell > reach()"
          ></span>
        }
      </div>
      @if (flags().length > 0) {
        <div class="track__flags" aria-hidden="true">
          @for (flag of flags(); track flag) {
            <span
              class="track__flag"
              [style.left.px]="
                cells().indexOf(flag) * size().pitch + size().block / 2
              "
            ></span>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './step-track.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'slider',
    tabindex: '0',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuemin]': 'stops()[0]',
    '[attr.aria-valuemax]': 'stops().at(-1)',
    '[attr.aria-valuenow]': 'value()',
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'move($event)',
    '(keydown)': 'key($event)',
  },
})
export class StepTrackComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly box = signal({ width: 0, left: 0 });

  readonly cells = input.required<readonly number[]>();
  readonly stops = input.required<readonly number[]>();
  readonly marked = input<readonly number[]>([]);
  readonly flags = input<readonly number[]>([]);
  readonly value = input.required<number>();
  readonly fromIvs = input(0);
  readonly reach = input.required<number>();
  readonly label = input.required<string>();
  readonly changed = output<number>();

  protected readonly markedTotals = computed(() => new Set(this.marked()));
  protected readonly size = computed(() => {
    const ratio = window.devicePixelRatio || 1;
    const { width, left } = this.box();
    const start = Math.ceil(left * ratio) / ratio - left;
    const room = Math.floor((width - start) * ratio);
    const pitch = Math.floor(room / (this.cells().length || 1)) / ratio;
    const gap = Math.max(1, Math.floor(ratio)) / ratio;
    return { start, pitch, block: Math.max(0, pitch - gap) };
  });

  constructor() {
    const host = this.host.nativeElement;
    const observer = new ResizeObserver(() => {
      const { width, left } = host.getBoundingClientRect();
      this.box.set({ width, left });
    });
    observer.observe(host);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  protected start(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.host.nativeElement.setPointerCapture(event.pointerId);
    this.pick(event);
  }

  protected move(event: PointerEvent): void {
    if (this.host.nativeElement.hasPointerCapture(event.pointerId))
      this.pick(event);
  }

  private pick(event: PointerEvent): void {
    const cells = this.cells();
    const { left } = this.host.nativeElement.getBoundingClientRect();
    const { pitch, start } = this.size();
    if (!pitch) return;
    const index = Math.ceil((event.clientX - left - start) / pitch) - 1;
    const stops = this.stops();
    const floor = stops[0] ?? 0;
    const raw = cells[Math.min(index, cells.length - 1)] ?? floor;
    const next = stops[nearestIndex(stops, raw)] ?? raw;
    if (next !== this.value()) this.changed.emit(next);
  }

  protected key(event: KeyboardEvent): void {
    const stops = [...this.stops()];
    const marks = [...this.marked()];
    const now = this.value();
    const after = (list: number[]) => list.find((stop) => stop > now);
    const before = (list: number[]) =>
      [...list].reverse().find((stop) => stop < now);
    const moves: Record<string, () => number | undefined> = {
      ArrowRight: () => after(stops),
      ArrowUp: () => after(stops),
      ArrowLeft: () => before(stops),
      ArrowDown: () => before(stops),
      PageUp: () => after(marks),
      PageDown: () => before(marks),
      Home: () => stops[0],
      End: () => stops.at(-1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const next = move();
    if (next !== undefined) this.changed.emit(next);
  }
}
