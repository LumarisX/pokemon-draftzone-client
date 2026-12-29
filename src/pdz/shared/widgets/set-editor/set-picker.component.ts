import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';

export interface PickerOption {
  readonly id: string;
  readonly name: string;
  readonly type?: string;
  readonly icon?: string;
  readonly note?: string;
  readonly description?: string;
  readonly iconUrl?: string;
}

export interface PickerGroup {
  readonly label: string | null;
  readonly options: readonly PickerOption[];
}

interface PickerRow {
  readonly heading: string | null;
  readonly option: PickerOption;
  readonly index: number;
}

const MOST_ROWS = 120;

let nextPickerId = 0;

@Component({
  selector: 'pdz-set-picker',
  imports: [
    ButtonComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
    PokemonTypeComponent,
  ],
  template: `
    <pdz-menu
      class="picker__menu"
      role="dialog"
      align="start"
      [aria-label]="'Choose: ' + label()"
    >
      <button
        pdz-button
        pdz-menu-trigger
        block
        class="picker__trigger"
        variant="outlined"
        color="neutral"
        [size]="size()"
        [attr.aria-label]="label() + ': ' + (current()?.name ?? 'none')"
      >
        @if (current(); as option) {
          @if (option.iconUrl; as iconUrl) {
            <img
              class="picker__image"
              alt=""
              [src]="iconUrl"
              (load)="showImage($event, true)"
              (error)="showImage($event, false)"
            />
          }
          @if (option.type; as type) {
            <pdz-pokemon-type size="sm" content="icon" [type]="type" />
          }
          <span class="picker__name">{{ option.name }}</span>
        } @else {
          <span class="picker__name picker__name--none">{{
            placeholder()
          }}</span>
        }
        <pdz-icon class="picker__arrow" name="keyboard_arrow_down" size="sm" />
      </button>

      @if (open()) {
        <div class="picker">
          <label pdz-field>
            <input
              #search
              pdz-input
              size="sm"
              type="search"
              role="combobox"
              aria-expanded="true"
              autocomplete="off"
              spellcheck="false"
              placeholder="Search"
              [attr.aria-label]="'Search ' + label()"
              [attr.aria-controls]="listId"
              [attr.aria-activedescendant]="
                rows().length ? rowId(active()) : null
              "
              [value]="query()"
              (input)="filter($any($event.target).value)"
              (keydown)="onKey($event)"
            />
          </label>
          <div
            class="picker__list"
            role="listbox"
            [id]="listId"
            [attr.aria-label]="label()"
          >
            @for (row of rows(); track row.option.id + row.index) {
              @if (row.heading) {
                <p class="picker__heading" role="presentation">
                  {{ row.heading }}
                </p>
              }
              <button
                type="button"
                role="option"
                tabindex="-1"
                class="picker__row"
                [id]="rowId(row.index)"
                [class.picker__row--active]="row.index === active()"
                [class.picker__row--on]="row.option.id === value()"
                [attr.aria-selected]="row.option.id === value()"
                (click)="pick(row.option.id)"
              >
                @if (row.option.iconUrl; as iconUrl) {
                  <img
                    class="picker__image"
                    alt=""
                    [src]="iconUrl"
                    (load)="showImage($event, true)"
                    (error)="showImage($event, false)"
                  />
                }
                @if (row.option.type; as type) {
                  <pdz-pokemon-type size="sm" content="icon" [type]="type" />
                }
                @if (row.option.icon; as icon) {
                  <pdz-icon size="sm" [name]="icon" />
                }
                <span class="picker__text">
                  <span class="picker__name">{{ row.option.name }}</span>
                  @if (row.option.description; as description) {
                    <span class="picker__description">{{ description }}</span>
                  }
                </span>
                @if (row.option.note; as note) {
                  <span class="picker__note">{{ note }}</span>
                }
              </button>
            } @empty {
              <p class="picker__empty">No matches</p>
            }
            @if (cut()) {
              <p class="picker__empty">Search to see the rest</p>
            }
          </div>
          @if (clearable() && value()) {
            <button
              pdz-button
              block
              size="sm"
              variant="ghost"
              color="neutral"
              icon="close"
              (click)="pick(null)"
            >
              {{ placeholder() }}
            </button>
          }
        </div>
      }
    </pdz-menu>
  `,
  styleUrl: './set-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetPickerComponent {
  readonly groups = input.required<readonly PickerGroup[]>();
  readonly value = input<string | null>(null);
  readonly label = input.required<string>();
  readonly placeholder = input('None');
  readonly size = input<'sm' | 'md'>('sm');
  readonly clearable = input(false, { transform: booleanAttribute });
  readonly picked = output<string | null>();

  private readonly menu = viewChild.required(MenuComponent);
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly uid = nextPickerId++;

  protected readonly listId = `pdz-set-picker-${this.uid}`;
  protected readonly query = signal('');
  protected readonly active = signal(0);
  protected readonly open = computed(() => this.menu().isOpen());

  protected readonly current = computed<PickerOption | undefined>(() => {
    const value = this.value();
    if (!value) return undefined;
    for (const { options } of this.groups()) {
      const found = options.find(({ id }) => id === value);
      if (found) return found;
    }
    return { id: value, name: value };
  });

  private readonly matches = computed(() => {
    const query = this.query().trim().toLowerCase();
    const starts = ({ name }: PickerOption) =>
      name.toLowerCase().startsWith(query);
    return this.groups().map(({ label, options }) => {
      if (!query) return { label, options };
      const found = options.filter(({ name }) =>
        name.toLowerCase().includes(query),
      );
      return {
        label,
        options: [
          ...found.filter(starts),
          ...found.filter((option) => !starts(option)),
        ],
      };
    });
  });

  protected readonly rows = computed<PickerRow[]>(() =>
    this.matches()
      .flatMap(({ label, options }) =>
        options.map((option, place) => ({
          heading: place === 0 ? label : null,
          option,
        })),
      )
      .slice(0, MOST_ROWS)
      .map((row, index) => ({ ...row, index })),
  );

  protected readonly cut = computed(
    () =>
      this.matches().reduce((total, { options }) => total + options.length, 0) >
      MOST_ROWS,
  );

  constructor() {
    effect(() => {
      const search = this.search()?.nativeElement;
      if (!search) return;
      const place = untracked(this.rows).findIndex(
        ({ option }) => option.id === untracked(this.value),
      );
      this.active.set(Math.max(0, place));
      setTimeout(() => {
        search.focus();
        if (place > 0) this.reveal();
      });
    });
  }

  protected rowId(index: number): string {
    return `${this.listId}-${index}`;
  }

  protected showImage(event: Event, loaded: boolean): void {
    (event.target as HTMLImageElement).hidden = !loaded;
  }

  protected filter(query: string): void {
    this.query.set(query);
    this.active.set(0);
  }

  protected onKey(event: KeyboardEvent): void {
    const last = this.rows().length - 1;
    if (event.key === 'Enter') {
      event.preventDefault();
      const row = this.rows()[this.active()];
      if (row) this.pick(row.option.id);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const next = this.active() + (event.key === 'ArrowDown' ? 1 : -1);
    this.active.set(next < 0 ? last : next > last ? 0 : next);
    this.reveal();
  }

  private reveal(): void {
    document
      .getElementById(this.rowId(this.active()))
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  protected pick(id: string | null): void {
    this.picked.emit(id);
    this.filter('');
    this.menu().close();
  }
}
