import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { findNature, type Nature, NEUTRAL_NATURE } from '@pdz/sets';
import { NatureGridComponent, statName } from './nature-grid.component';

@Component({
  selector: 'pdz-nature-picker',
  imports: [
    ButtonComponent,
    IconComponent,
    MenuComponent,
    MenuTriggerDirective,
    NatureGridComponent,
  ],
  template: `
    <pdz-menu
      class="nature__menu"
      role="dialog"
      align="start"
      aria-label="Choose a nature"
    >
      <button
        pdz-button
        pdz-menu-trigger
        block
        class="nature__trigger"
        variant="outlined"
        color="neutral"
        [size]="size()"
        [attr.aria-label]="'Nature: ' + current().name"
      >
        <span class="nature__name">{{ current().name }}</span>
        <span class="nature__effect">
          @if (current().boost === current().drop) {
            No change
          } @else {
            <span class="nature__up">+{{ nameOf(current().boost) }}</span>
            <span class="nature__down">−{{ nameOf(current().drop) }}</span>
          }
        </span>
        <pdz-icon class="nature__arrow" name="keyboard_arrow_down" size="sm" />
      </button>

      <pdz-nature-grid
        class="nature__panel"
        [value]="value()"
        (picked)="pick($event)"
      />
    </pdz-menu>
  `,
  styleUrl: './nature-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NaturePickerComponent {
  readonly value = input<string | undefined>();
  readonly size = input<'sm' | 'md'>('md');
  readonly picked = output<Nature>();

  private readonly menu = viewChild.required(MenuComponent);

  protected readonly nameOf = statName;

  protected readonly current = computed(() => {
    const name = this.value();
    return (name && findNature(name)) || NEUTRAL_NATURE;
  });

  protected pick(nature: Nature): void {
    this.picked.emit(nature);
    this.menu().close();
  }
}
