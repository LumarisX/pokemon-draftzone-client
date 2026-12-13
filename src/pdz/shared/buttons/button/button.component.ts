import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TooltipService } from '@pdz/shared/tooltip/tooltip.service';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'ghost' | 'link';
export type ButtonColor =
  | 'primary'
  | 'secondary'
  | 'neutral'
  | 'danger'
  | 'success';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';
export type ButtonType = 'button' | 'submit' | 'reset';

@Component({
  selector: 'button[pdz-button], a[pdz-button], label[pdz-button]',
  imports: [IconComponent],
  template: `
    @if (loading()) {
      <span class="pdz-btn__spinner" aria-hidden="true"></span>
    }
    <span class="pdz-btn__content">
      @if (icon()) {
        <pdz-icon aria-hidden="true" [name]="icon()!" [size]="iconSize()" />
      }
      <ng-content />
    </span>
  `,
  styleUrl: './button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pdz-btn',
    '[attr.data-variant]': 'variant()',
    '[attr.data-color]': 'color()',
    '[attr.data-size]': 'size()',
    '[class.pdz-btn--icon]': 'iconOnly()',
    '[class.pdz-btn--loading]': 'loading()',
    '[class.pdz-btn--block]': 'block()',
    '[class.pdz-btn--pill]': 'pill()',
    '[attr.type]': 'isButton ? type() : null',
    '[attr.aria-busy]': 'loading() ? true : null',
    '[class.pdz-btn--blocked]': 'blocked()',
    '[attr.disabled]': 'nativeDisabled()',
    '[attr.aria-disabled]': 'inert() ? true : null',
    '[attr.tabindex]': 'inert() && !isButton && !blocked() ? -1 : null',
    '(mouseenter)': 'showReason()',
    '(mouseleave)': 'hideReason()',
    '(focus)': 'onFocus()',
    '(blur)': 'hideReason()',
  },
})
export class ButtonComponent {
  variant = input<ButtonVariant>('filled');
  color = input<ButtonColor>('primary');
  size = input<ButtonSize>('md');
  disabled = input(false, { transform: booleanAttribute });
  iconOnly = input(false, { transform: booleanAttribute });
  loading = input(false, { transform: booleanAttribute });
  block = input(false, { transform: booleanAttribute });
  pill = input(false, { transform: booleanAttribute });
  type = input<ButtonType>('button');
  icon = input<string>();
  disabledReason = input<string | null | undefined>(null);

  protected iconSize = computed(
    () => ({ xs: 14, sm: 16, md: 18, lg: 20 })[this.size()],
  );

  private readonly element: HTMLElement = inject(ElementRef).nativeElement;
  private readonly tooltip = inject(TooltipService);
  protected readonly isButton = this.element.tagName === 'BUTTON';

  protected blocked = computed(
    () => !this.loading() && !!this.disabledReason()?.trim(),
  );
  protected inert = computed(
    () => this.disabled() || this.loading() || this.blocked(),
  );
  protected nativeDisabled = computed(() =>
    this.isButton && this.inert() && !this.blocked() ? '' : null,
  );

  constructor() {
    this.element.addEventListener(
      'click',
      (event) => {
        if (!this.blocked()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.showReason();
      },
      true,
    );
  }

  protected showReason(): void {
    const reason = this.disabledReason()?.trim();
    if (!this.blocked() || !reason) return;
    this.tooltip.show(this.element, reason, 'above');
  }

  protected hideReason(): void {
    this.tooltip.hide(this.element);
  }

  protected onFocus(): void {
    if (this.element.matches(':focus-visible')) this.showReason();
  }
}
