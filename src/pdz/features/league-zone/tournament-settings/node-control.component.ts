import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { DurationInputComponent } from '@pdz/shared/inputs/duration/duration-input.component';
import { CustomSlotComponent } from './custom-slot.component';
import { PickOrderDiagramComponent } from './pick-order-diagram.component';
import { AnyControlSpec, ChoiceOption } from './settings-schema';
import { TournamentSettingsStore } from './tournament-settings.store';

@Component({
  selector: 'pdz-node-control',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    CheckComponent,
    ChoiceDirective,
    FieldComponent,
    HelpComponent,
    InputDirective,
    DurationInputComponent,
    SelectComponent,
    SelectOptionComponent,
    PickOrderDiagramComponent,
    CustomSlotComponent,
  ],
  template: `
    @let control = spec();
    @switch (control.kind) {
      @case ('text') {
        <label
          pdz-field
          [label]="control.label"
          [hint]="control.hint"
          [required]="!!control.required"
        >
          <input
            pdz-input
            type="text"
            [disabled]="disabled()"
            [placeholder]="control.placeholder ?? ''"
            [attr.maxlength]="control.maxLength ?? null"
            [ngModel]="text()"
            (ngModelChange)="set($event)"
            [ngModelOptions]="{ standalone: true }"
          />
        </label>
      }
      @case ('textarea') {
        <label pdz-field [label]="control.label">
          <textarea
            pdz-input
            [rows]="control.rows ?? 3"
            [disabled]="disabled()"
            [ngModel]="text()"
            (ngModelChange)="set($event)"
            [ngModelOptions]="{ standalone: true }"
          ></textarea>
        </label>
      }
      @case ('number') {
        <label pdz-field [label]="control.label" [hint]="control.unit">
          <input
            pdz-input
            class="node-control__number"
            type="number"
            [attr.min]="control.min ?? null"
            [attr.max]="control.max ?? null"
            [disabled]="disabled()"
            [ngModel]="number()"
            (ngModelChange)="set($event)"
            [ngModelOptions]="{ standalone: true }"
          />
        </label>
      }
      @case ('toggle') {
        <label pdz-check>
          <input
            pdz-checkbox
            type="checkbox"
            [disabled]="disabled()"
            [ngModel]="boolean()"
            (ngModelChange)="set($event)"
            [ngModelOptions]="{ standalone: true }"
          />
          <span>{{ control.label }}</span>
        </label>
      }
      @case ('multi') {
        <div pdz-field [label]="control.label">
          <div class="node-control__choices">
            @for (option of control.options; track option.value) {
              <label pdz-check>
                <input
                  pdz-checkbox
                  type="checkbox"
                  [disabled]="disabled()"
                  [ngModel]="list().includes(option.value)"
                  (ngModelChange)="
                    toggleOption(control.options, option.value, $event)
                  "
                  [ngModelOptions]="{ standalone: true }"
                />
                <span>{{ option.label }}</span>
              </label>
            }
          </div>
        </div>
      }
      @case ('choice') {
        @if (control.as === 'radio') {
          <div pdz-field [label]="control.label">
            <div class="node-control__choices">
              @for (option of control.options; track option.value) {
                <div class="node-control__option">
                  <span class="node-control__choice">
                    <label pdz-check>
                      <input
                        pdz-radio
                        type="radio"
                        [id]="optionId(option)"
                        [name]="control.key"
                        [value]="option.value"
                        [disabled]="disabled() || unavailable(option)"
                        [ngModel]="text()"
                        (ngModelChange)="set($event)"
                        [ngModelOptions]="{ standalone: true }"
                      />
                      <span>{{ option.label }}</span>
                    </label>
                    @if (option.help) {
                      <pdz-help [label]="option.label" [text]="option.help" />
                    }
                  </span>
                  @if (option.pickOrder; as progression) {
                    <label
                      class="node-control__diagram"
                      [attr.for]="optionId(option)"
                    >
                      <pdz-pick-order-diagram [progression]="progression" />
                    </label>
                  }
                </div>
              }
            </div>
          </div>
        } @else {
          <div pdz-field [label]="control.label">
            <pdz-select
              [attr.aria-label]="control.label"
              [disabled]="disabled()"
              [ngModel]="text()"
              (ngModelChange)="set($event)"
              [ngModelOptions]="{ standalone: true }"
            >
              @for (option of control.options; track option.value) {
                <pdz-option [value]="option.value" [label]="option.label" />
              }
            </pdz-select>
          </div>
        }
      }
      @case ('datetime') {
        <label pdz-field [label]="control.label" [required]="!!control.required">
          <input
            pdz-input
            type="datetime-local"
            [disabled]="disabled()"
            [ngModel]="text()"
            (ngModelChange)="set($event)"
            [ngModelOptions]="{ standalone: true }"
          />
        </label>
      }
      @case ('time') {
        <label pdz-field [label]="control.label">
          <input
            pdz-input
            class="node-control__time"
            type="time"
            [disabled]="disabled()"
            [ngModel]="text()"
            (ngModelChange)="set($event)"
            [ngModelOptions]="{ standalone: true }"
          />
        </label>
      }
      @case ('duration') {
        <pdz-duration-input
          [label]="control.label"
          [min]="control.min ?? 0"
          [disabled]="disabled()"
          [value]="number()"
          (valueChange)="set($event)"
        />
      }
      @case ('custom') {
        <pdz-custom-slot
          [control]="control"
          [disabled]="disabled()"
          [poolId]="poolId()"
        />
      }
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .node-control__number,
      .node-control__time {
        max-width: 8rem;
      }
      .node-control__choices {
        display: flex;
        flex-wrap: wrap;
        gap: var(--pdz-space-md);
      }
      .node-control__option {
        display: flex;
        flex-direction: column;
        gap: var(--pdz-space-xs);
      }
      .node-control__diagram {
        cursor: pointer;
      }
      .node-control__option:has(input:disabled) .node-control__diagram {
        cursor: not-allowed;
      }
      .node-control__choice {
        display: inline-flex;
        align-items: center;
        gap: var(--pdz-space-xs);
      }
    `,
  ],
})
export class NodeControlComponent {
  readonly spec = input.required<AnyControlSpec>();
  readonly disabled = input(false);
  readonly poolId = input<string | null>(null);

  private readonly store = inject(TournamentSettingsStore);

  private readonly key = computed(() => {
    const control = this.spec();
    return control.kind === 'custom' ? null : (control.key as string);
  });

  protected readonly text = computed(() => {
    const key = this.key();
    return key ? (this.store.read<string>(key, this.poolId()) ?? '') : '';
  });

  protected readonly number = computed(() => {
    const key = this.key();
    return key ? (this.store.read<number>(key, this.poolId()) ?? 0) : 0;
  });

  protected readonly boolean = computed(() => {
    const key = this.key();
    return key ? !!this.store.read<boolean>(key, this.poolId()) : false;
  });

  protected readonly list = computed(() => {
    const key = this.key();
    return key ? (this.store.read<string[]>(key, this.poolId()) ?? []) : [];
  });

  protected toggleOption(
    options: readonly ChoiceOption[],
    value: string,
    checked: boolean,
  ): void {
    const current = this.list();
    this.set(
      options
        .map((option) => option.value)
        .filter((entry) =>
          entry === value ? checked : current.includes(entry),
        ),
    );
  }

  protected optionId(option: ChoiceOption): string {
    return [this.poolId(), this.key(), option.value].filter(Boolean).join('-');
  }

  protected unavailable(option: ChoiceOption): boolean {
    return !!option.unavailable?.(this.store.draft());
  }

  protected set(value: unknown): void {
    const key = this.key();
    if (key) this.store.write(key, value, this.poolId());
  }
}
