import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import {
  TypeGridComponent,
  typeArtUrl,
} from '@pdz/shared/inputs/type-grid/type-grid.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { TERATYPES } from '@pdz/sets';

@Component({
  selector: 'pdz-tera-picker',
  imports: [
    ButtonComponent,
    IconComponent,
    MenuComponent,
    MenuTriggerDirective,
    TypeGridComponent,
  ],
  template: `
    <pdz-menu
      class="tera__menu"
      role="dialog"
      align="start"
      aria-label="Choose a Tera Type"
    >
      <button
        pdz-button
        pdz-menu-trigger
        block
        class="tera__trigger"
        variant="outlined"
        color="neutral"
        [size]="size()"
        [disabledReason]="fixed() ? 'This Tera Type cannot change' : null"
        [attr.aria-label]="label() + ': ' + (value() || 'none')"
      >
        @if (value(); as type) {
          <img class="tera__icon" alt="" [src]="iconOf(type)" />
          {{ type }}
        } @else {
          No Tera
        }
        @if (!fixed()) {
          <pdz-icon class="tera__arrow" name="keyboard_arrow_down" size="sm" />
        }
      </button>

      <div class="tera">
        @if (allowNone()) {
          <button
            pdz-button
            block
            size="sm"
            color="neutral"
            [variant]="value() ? 'ghost' : 'tonal'"
            [attr.aria-pressed]="!value()"
            (click)="pick('')"
          >
            No Tera
          </button>
        }
        <pdz-type-grid
          labelled
          [types]="types"
          [selected]="value() ? [value()!] : []"
          (picked)="pick($event)"
        />
      </div>
    </pdz-menu>
  `,
  styleUrl: './tera-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeraPickerComponent {
  readonly value = input<string | undefined>('');
  readonly label = input('Tera Type');
  readonly size = input<'sm' | 'md'>('md');
  readonly forced = input<string | undefined>();
  readonly allowNone = input(false, { transform: booleanAttribute });
  readonly picked = output<string>();

  private readonly menu = viewChild.required(MenuComponent);

  protected readonly types = TERATYPES;
  protected readonly fixed = computed(
    () => !!this.forced() && this.forced() === this.value(),
  );

  protected iconOf(type: string): string {
    return typeArtUrl(type, 'tera');
  }

  protected pick(type: string): void {
    this.picked.emit(type);
    this.menu().close();
  }
}
