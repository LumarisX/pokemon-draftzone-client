import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { TYPES } from '@pdz/shared/data';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import {
  FieldDefinition,
  OPERATOR_MAP,
  SearchFilter,
  SearchOperator,
} from '../pokemon-search.types';

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (
      (overflow === 'auto' || overflow === 'scroll') &&
      node.scrollHeight > node.clientHeight
    ) {
      return node;
    }
  }
  return null;
}

function revealInScroller(block: HTMLElement): void {
  const scroller = scrollParent(block);
  if (!scroller) return;
  const frame = scroller.getBoundingClientRect();
  const top = Math.max(frame.top, 0);
  const bottom = Math.min(frame.bottom, window.innerHeight);
  const rect = block.getBoundingClientRect();
  if (rect.bottom > bottom) {
    scroller.scrollTop += Math.min(rect.bottom - bottom, rect.top - top);
  } else if (rect.top < top) {
    scroller.scrollTop -= top - rect.top;
  }
}

type EditorKind ='number' | 'text' | 'pick' | 'boolean' | 'type';

type EditorValue = string | number | boolean | null;

@Component({
  selector: 'pdz-filter-editor',
  imports: [
    FormsModule,
    ButtonComponent,
    InputDirective,
    PokemonTypeComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './filter-editor.component.html',
  styleUrl: './filter-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterEditorComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly field = input.required<FieldDefinition>();
  readonly filter = input<SearchFilter | null>(null);
  readonly existing = input<readonly SearchFilter[]>([]);
  readonly options = input<readonly string[] | null>(null);

  readonly applied = output<SearchFilter>();
  readonly removed = output<SearchFilter>();
  readonly cancelled = output<void>();

  readonly operatorMap = OPERATOR_MAP;
  readonly types = TYPES;

  readonly kind = computed<EditorKind>(() => {
    const field = this.field();
    if (field.type === 'boolean') return 'boolean';
    if (field.valueType === 'type') return 'type';
    if (field.type === 'number') return 'number';
    return this.options()?.length ? 'pick' : 'text';
  });

  readonly picked = computed(() => {
    const editing = this.filter();
    const operator = this.operator();
    return new Map(
      this.existing()
        .filter((entry) => entry !== editing && entry.operator === operator)
        .map((entry) => [entry.value, entry] as const),
    );
  });

  readonly available = computed(() => {
    const picked = this.picked();
    return (this.options() ?? []).filter((option) => !picked.has(option));
  });

  readonly operator = linkedSignal<SearchOperator>(() => {
    const existing = this.filter()?.operator;
    if (existing) return existing;
    const { type, operators } = this.field();
    return type === 'number' && operators.includes('gte') ? 'gte' : operators[0];
  });

  readonly value = linkedSignal<EditorValue>(() => this.filter()?.value ?? null);

  readonly actionLabel = computed(() => (this.filter() ? 'Update' : 'Add'));

  constructor() {
    afterNextRender(() => {
      const el = this.host.nativeElement;
      revealInScroller(el.parentElement ?? el);
      el.querySelector<HTMLInputElement>('input.pdz-input')?.focus({
        preventScroll: true,
      });
    });
  }

  choose(value: EditorValue): void {
    this.value.set(value);
    this.submit();
  }

  isPicked(value: string): boolean {
    return this.picked().has(value) || this.value() === value;
  }

  pickType(type: string): void {
    const existing = this.picked().get(type);
    if (existing && !this.filter()) this.removed.emit(existing);
    else this.choose(type);
  }

  submit(): void {
    const value = this.committedValue();
    if (value === null) {
      this.host.nativeElement
        .querySelector<HTMLInputElement>('input.pdz-input')
        ?.focus();
      return;
    }
    this.applied.emit({
      field: this.field().key,
      operator: this.operator(),
      value,
    });
    if (!this.filter()) this.value.set(null);
  }

  private committedValue(): string | number | boolean | null {
    const value = this.value();
    if (value === null) return null;
    switch (this.kind()) {
      case 'number': {
        if (value === '') return null;
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
      }
      case 'boolean':
        return typeof value === 'boolean' ? value : null;
      default: {
        const text = String(value).trim();
        return text ? text : null;
      }
    }
  }
}
