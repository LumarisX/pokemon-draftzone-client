import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import type { PickerOption } from '@pdz/shared/widgets/set-editor/set-picker.component';

const WORTH_SEARCHING = 8;

@Component({
  selector: 'pdz-choice-list',
  imports: [FieldComponent, InputDirective],
  template: `
    @if (options().length > worthSearching) {
      <label pdz-field>
        <input
          pdz-input
          size="sm"
          type="search"
          autocomplete="off"
          spellcheck="false"
          [placeholder]="'Search ' + label().toLowerCase()"
          [attr.aria-label]="'Search ' + label()"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
          (keydown.enter)="pickFirst()"
        />
      </label>
    }
    <div class="list" role="group" [attr.aria-label]="label()">
      @if (none() && !query()) {
        <button
          type="button"
          class="list__row"
          [class.list__row--on]="!value()"
          [attr.aria-pressed]="!value()"
          (click)="picked.emit(null)"
        >
          {{ none() }}
        </button>
      }
      @for (option of rows(); track option.id) {
        <button
          type="button"
          class="list__row"
          [class.list__row--on]="option.id === value()"
          [attr.aria-pressed]="option.id === value()"
          (click)="picked.emit(option.id)"
        >
          <span class="list__name">{{ option.name }}</span>
          @if (option.description) {
            <span class="list__about">{{ option.description }}</span>
          }
        </button>
      } @empty {
        <p class="list__none">No matches</p>
      }
    </div>
  `,
  styleUrl: './choice-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoiceListComponent {
  readonly label = input.required<string>();
  readonly options = input.required<readonly PickerOption[]>();
  readonly value = input<string | undefined>();
  readonly none = input<string>();
  readonly picked = output<string | null>();

  protected readonly worthSearching = WORTH_SEARCHING;
  protected readonly query = signal('');
  protected readonly rows = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.options().filter(({ name, description }) =>
      `${name} ${description ?? ''}`.toLowerCase().includes(query),
    );
  });

  protected pickFirst(): void {
    const first = this.rows()[0];
    if (this.query().trim() && first) this.picked.emit(first.id);
  }
}
