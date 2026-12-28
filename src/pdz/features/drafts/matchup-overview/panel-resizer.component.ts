import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  NgZone,
  output,
} from '@angular/core';

const KEY_STEP = 32;

@Component({
  selector: 'pdz-panel-resizer',
  template: `<span class="grip" aria-hidden="true"></span>`,
  styleUrl: './panel-resizer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'separator',
    tabindex: '0',
    'aria-orientation': 'vertical',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuenow]': 'percent()',
    '(keydown)': 'key($event)',
    '(dblclick)': 'resetWidth.emit()',
  },
})
export class PanelResizerComponent {
  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);

  readonly panel = input.required<HTMLElement>();
  readonly percent = input.required<number>();
  readonly label = input.required<string>();
  readonly resized = output<number>();
  readonly resetWidth = output<void>();

  private drag: { pointer: number; x: number; width: number } | null = null;
  private frame = 0;

  constructor() {
    afterNextRender(() =>
      this.zone.runOutsideAngular(() => {
        this.host.addEventListener('pointerdown', this.start);
        this.host.addEventListener('pointermove', this.move);
        this.host.addEventListener('lostpointercapture', this.end);
      }),
    );
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }

  private readonly start = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    event.preventDefault();
    this.host.focus({ preventScroll: true });
    this.host.setPointerCapture(event.pointerId);
    this.drag = {
      pointer: event.pointerId,
      x: event.clientX,
      width: this.width(),
    };
    this.panel().toggleAttribute('data-resizing', true);
  };

  private readonly move = (event: PointerEvent): void => {
    const drag = this.drag;
    if (drag?.pointer !== event.pointerId) return;
    const width = drag.width + drag.x - event.clientX;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.show(width));
  };

  private readonly end = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    cancelAnimationFrame(this.frame);
    if (event.clientX !== drag.x) {
      this.show(drag.width + drag.x - event.clientX);
      this.commit();
    }
    this.panel().toggleAttribute('data-resizing', false);
  };

  protected key(event: KeyboardEvent): void {
    const step =
      event.key === 'ArrowLeft'
        ? KEY_STEP
        : event.key === 'ArrowRight'
          ? -KEY_STEP
          : 0;
    if (step === 0) return;
    event.preventDefault();
    this.panel().toggleAttribute('data-resizing', true);
    this.show(this.width() + step);
    this.commit();
    this.panel().toggleAttribute('data-resizing', false);
  }

  private width(): number {
    return this.panel().getBoundingClientRect().width;
  }

  private show(width: number): void {
    this.panel().style.setProperty('--panel-width', `${Math.max(0, width)}px`);
  }

  private commit(): void {
    const room = this.panel().parentElement?.clientWidth || 1;
    const percent = Math.round((this.width() / room) * 1000) / 10;
    this.panel().style.setProperty('--panel-width', `${percent}%`);
    this.zone.run(() => this.resized.emit(percent));
  }
}
