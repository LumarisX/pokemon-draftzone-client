import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import {
  findNature,
  getNature,
  type Nature,
  NEUTRAL_NATURE,
  type Stat,
  STATS,
} from '@pdz/sets';

const NATURE_STATS = STATS.filter((stat) => stat.id !== 'hp');

const statName = (id: Stat) => STATS.find((stat) => stat.id === id)?.name ?? id;

function describeNature(nature: Nature): string {
  if (nature.boost === nature.drop) return 'No change';
  return `+${statName(nature.boost)} −${statName(nature.drop)}`;
}

@Component({
  selector: 'pdz-nature-picker',
  imports: [
    ButtonComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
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

      <div class="nature">
        <label pdz-field>
          <input
            pdz-input
            size="sm"
            type="search"
            autocomplete="off"
            spellcheck="false"
            placeholder="Type a name, or pick below"
            aria-label="Find a nature by name"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
            (keydown.enter)="$event.preventDefault(); pickFirst()"
          />
        </label>
        <table class="nature__grid">
          <thead>
            <tr>
              <td></td>
              @for (drop of stats; track drop.id) {
                <th scope="col" class="nature__down">−{{ drop.name }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of grid; track row.boost.id) {
              <tr>
                <th scope="row" class="nature__up">+{{ row.boost.name }}</th>
                @for (nature of row.natures; track nature.name) {
                  <td>
                    <button
                      type="button"
                      class="nature__cell"
                      [class.nature__cell--neutral]="
                        nature.boost === nature.drop
                      "
                      [class.nature__cell--on]="nature.name === current().name"
                      [class.nature__cell--miss]="!matches(nature)"
                      [attr.aria-pressed]="nature.name === current().name"
                      [attr.aria-label]="nature.name + ', ' + describe(nature)"
                      (click)="pick(nature)"
                    >
                      {{ nature.name }}
                    </button>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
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

  protected readonly stats = NATURE_STATS;
  protected readonly describe = describeNature;
  protected readonly nameOf = statName;
  protected readonly query = signal('');
  protected readonly grid = NATURE_STATS.map((boost) => ({
    boost,
    natures: NATURE_STATS.map((drop) => getNature(boost.id, drop.id)),
  }));

  protected readonly current = computed(() => {
    const name = this.value();
    return (name && findNature(name)) || NEUTRAL_NATURE;
  });

  protected matches(nature: Nature): boolean {
    return nature.name
      .toLowerCase()
      .startsWith(this.query().trim().toLowerCase());
  }

  protected pickFirst(): void {
    if (!this.query().trim()) return;
    const found = this.grid
      .flatMap((row) => row.natures)
      .find((nature) => this.matches(nature));
    if (found) this.pick(found);
  }

  protected pick(nature: Nature): void {
    this.picked.emit(nature);
    this.query.set('');
    this.menu().close();
  }
}
