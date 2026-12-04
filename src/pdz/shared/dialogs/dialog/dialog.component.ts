import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { safeStorage } from '@pdz/core/utils/storage';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';

export type DialogSize = 'sm' | 'md' | 'lg' | 'full';
export type DialogPlacement = 'center' | 'end';

let nextDialogId = 0;

const RESIZE_MIN = 320;
const RESIZE_GUTTER = 48;
const RESIZE_STEP = 32;

@Component({
  selector: 'pdz-dialog',
  imports: [ButtonComponent, IconComponent],
  template: `
    <dialog
      #surface
      class="pdz-dialog__surface"
      [attr.data-size]="size()"
      [attr.data-placement]="placement()"
      [attr.data-modal]="modal()"
      [attr.data-resized]="canResize() && width() ? '' : null"
      [style.--pdz-dialog-width]="canResize() && width() ? width() + 'px' : null"
      (keydown.escape)="onEscape($event)"
      [attr.aria-labelledby]="heading() ? headingId : null"
      (cancel)="onCancel($event)"
      (click)="onSurfaceClick($event)"
      (close)="onNativeClose()"
    >
      <div class="pdz-dialog__panel" #panel>
        @if (canResize()) {
          <div
            class="pdz-dialog__resize"
            role="separator"
            tabindex="0"
            aria-orientation="vertical"
            aria-label="Resize panel"
            [attr.aria-valuenow]="width() ?? null"
            [attr.aria-valuemin]="minWidth"
            [class.pdz-dialog__resize--dragging]="dragging()"
            (pointerdown)="startResize($event)"
            (pointermove)="moveResize($event)"
            (pointerup)="endResize($event)"
            (pointercancel)="endResize($event)"
            (dblclick)="resetWidth()"
            (keydown)="resizeByKey($event)"
          ></div>
        }
        <header class="pdz-dialog__header">
          <div class="pdz-dialog__titles">
            @if (heading()) {
              <h2 class="pdz-dialog__heading" [id]="headingId">
                {{ heading() }}
              </h2>
            }
            @if (subheading()) {
              <p class="pdz-dialog__subheading">{{ subheading() }}</p>
            }
            <ng-content select="[pdz-dialog-header]" />
          </div>
          <ng-content select="[pdz-dialog-header-actions]" />
          @if (dismissible()) {
            <button
              pdz-button
              class="pdz-dialog__close"
              variant="ghost"
              color="neutral"
              size="sm"
              iconOnly
              pill
              aria-label="Close dialog"
              (click)="close()"
            >
              <pdz-icon aria-hidden="true" name="xmark" [size]="16" />
            </button>
          }
        </header>
        <div class="pdz-dialog__body"><ng-content /></div>
        <footer class="pdz-dialog__footer">
          <ng-content select="[pdz-dialog-footer]" />
        </footer>
      </div>
    </dialog>
  `,
  styleUrl: './dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pdz-dialog' },
})
export class DialogComponent {
  open = model(false);
  heading = input<string>();
  subheading = input<string>();
  size = input<DialogSize>('md');
  placement = input<DialogPlacement>('center');
  modal = input(true, { transform: booleanAttribute });
  dismissible = input(true, { transform: booleanAttribute });
  resizable = input(false, { transform: booleanAttribute });
  resizeKey = input<string>();

  closed = output<void>();

  protected readonly headingId = `pdz-dialog-heading-${nextDialogId++}`;
  protected readonly minWidth = RESIZE_MIN;
  protected readonly canResize = computed(
    () => this.resizable() && this.placement() === 'end',
  );
  protected readonly width = linkedSignal<number | null>(() => {
    const key = this.resizeKey();
    const stored = key ? Number(safeStorage.get(key)) : 0;
    return stored >= RESIZE_MIN ? stored : null;
  });
  protected readonly dragging = signal(false);

  private readonly surface =
    viewChild.required<ElementRef<HTMLDialogElement>>('surface');
  private readonly panel =
    viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly document = inject(DOCUMENT);

  constructor() {
    effect(() => {
      const element = this.surface().nativeElement;
      const modal = this.modal();
      if (this.open()) {
        if (!element.open) {
          if (modal) element.showModal();
          else element.show();
        }
      } else if (element.open) {
        element.close();
      }
      this.document.body.classList.toggle(
        'pdz-dialog-scroll-lock',
        this.open() && modal,
      );
    });

    effect((onCleanup) => {
      if (!this.open() || this.modal() || !this.dismissible()) return;
      const element = this.surface().nativeElement;
      const outside = (event: Event) =>
        !event.composedPath().includes(element);
      let pressedOutside = false;
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = outside(event);
      };
      const onClick = (event: MouseEvent) => {
        if (pressedOutside && outside(event)) this.close();
        pressedOutside = false;
      };
      this.document.addEventListener('pointerdown', onPointerDown, true);
      this.document.addEventListener('click', onClick);
      onCleanup(() => {
        this.document.removeEventListener('pointerdown', onPointerDown, true);
        this.document.removeEventListener('click', onClick);
      });
    });
  }

  close() {
    this.open.set(false);
  }

  protected onCancel(event: Event) {
    event.preventDefault();
    if (this.dismissible()) this.close();
  }

  protected onEscape(event: Event) {
    if (this.modal() || !this.dismissible()) return;
    event.preventDefault();
    this.close();
  }

  protected onSurfaceClick(event: MouseEvent) {
    if (!this.dismissible()) return;
    if (event.target === this.surface().nativeElement) this.close();
  }

  protected onNativeClose() {
    this.open.set(false);
    this.closed.emit();
  }

  protected startResize(event: PointerEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.dragging.set(true);
  }

  protected moveResize(event: PointerEvent) {
    if (!this.dragging()) return;
    const right = this.panel().nativeElement.getBoundingClientRect().right;
    this.width.set(this.clampWidth(right - event.clientX));
  }

  protected endResize(event: PointerEvent) {
    if (!this.dragging()) return;
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    this.dragging.set(false);
    this.storeWidth();
  }

  protected resizeByKey(event: KeyboardEvent) {
    const direction =
      event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    const current =
      this.width() ?? this.panel().nativeElement.getBoundingClientRect().width;
    this.width.set(this.clampWidth(current + direction * RESIZE_STEP));
    this.storeWidth();
  }

  protected resetWidth() {
    this.width.set(null);
    const key = this.resizeKey();
    if (key) safeStorage.remove(key);
  }

  private clampWidth(value: number): number {
    const max = Math.max(
      RESIZE_MIN,
      this.document.documentElement.clientWidth - RESIZE_GUTTER,
    );
    return Math.round(Math.min(Math.max(value, RESIZE_MIN), max));
  }

  private storeWidth() {
    const key = this.resizeKey();
    const width = this.width();
    if (key && width) safeStorage.set(key, String(width));
  }
}
