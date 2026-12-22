import {
  CdkVirtualScrollViewport,
  ScrollingModule,
  VIRTUAL_SCROLL_STRATEGY,
} from '@angular/cdk/scrolling';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  booleanAttribute,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Injector,
  input,
  NgZone,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { DataService } from '@pdz/core/services/data.service';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { BehaviorSubject, combineLatest, Observable, of, Subject } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  startWith,
  switchMap,
  takeUntil,
} from 'rxjs/operators';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  PokemonSearchOption,
  SearchRow,
  SearchTier,
  flatRows,
  tierAt,
  tierRows,
  tierStart,
} from './pokemon-search-rows';
import { RowScrollStrategy } from './row-scroll-strategy';

export type { PokemonSearchOption } from './pokemon-search-rows';

const OPTION_HEIGHT = 44;
const HEADING_HEIGHT = 28;
const MAX_LIST_HEIGHT = 308;
const PANEL_GAP = 4;
const VIEWPORT_MARGIN = 8;
const MIN_PANEL_SPACE = 200;
const MIN_PANEL_HEIGHT = 120;

let nextSearchId = 0;

@Component({
  selector: 'pdz-pokemon-search',
  imports: [
    NgTemplateOutlet,
    ScrollingModule,
    ReactiveFormsModule,
    IconComponent,
    SpriteComponent,
    ButtonComponent,
  ],
  templateUrl: './pokemon-search.component.html',
  styleUrl: './pokemon-search.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PokemonSearchComponent),
      multi: true,
    },
    { provide: RowScrollStrategy, useFactory: () => new RowScrollStrategy() },
    { provide: VIRTUAL_SCROLL_STRATEGY, useExisting: RowScrollStrategy },
  ],
})
export class PokemonSearchComponent
  implements ControlValueAccessor, OnInit, OnDestroy
{
  private readonly dataService = inject(DataService);
  private readonly destroy$ = new Subject<void>();
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly zone = inject(NgZone);
  private blurTimeout?: ReturnType<typeof setTimeout>;
  private editTimeout?: ReturnType<typeof setTimeout>;
  private reposition?: () => void;
  readonly options$ = input<BehaviorSubject<DraftPokemon[]>>();
  readonly placeholder = input('Search Pokémon...');
  readonly takenIds = input<(string | null | undefined)[]>([]);

  readonly mode = input<'search' | 'select'>('search');
  readonly density = input<'comfortable' | 'compact'>('comfortable');
  readonly size = input<'sm' | 'md'>('md');
  readonly appearance = input<'field' | 'plain'>('field');
  readonly locked = input(false, { transform: booleanAttribute });
  readonly clearable = input(true, { transform: booleanAttribute });
  readonly detail = input('');
  readonly note = input('');
  readonly maxCost = input<number | null>(null);

  readonly ruleset = input<string | null>(null);

  private readonly ruleset$ = toObservable(this.ruleset);
  private readonly optionsInput$ = toObservable(this.options$);
  @Output() pokemonSelected = new EventEmitter<DraftPokemon>();
  @Output() selectionCleared = new EventEmitter<void>();

  query = new FormControl<string>('', { nonNullable: true });
  rows = new BehaviorSubject<SearchRow[]>([]);
  highlightedIndex = 0;
  topIndex = 0;
  isOpen = false;
  isEditing = false;
  disabled = false;
  value: DraftPokemon | null = null;

  private readonly scroll = inject(RowScrollStrategy);
  private readonly uid = nextSearchId++;
  readonly listboxId = `pdz-pokemon-search-listbox-${this.uid}`;

  optionId(index: number): string {
    return `pdz-pokemon-search-option-${this.uid}-${index}`;
  }

  get activeOptionId(): string | null {
    return this.isOpen && this.rows.value[this.highlightedIndex]?.option
      ? this.optionId(this.highlightedIndex)
      : null;
  }

  @ViewChild('fieldEl', { static: true })
  fieldEl?: ElementRef<HTMLElement>;

  @ViewChild('panelEl', { static: true })
  panelEl?: ElementRef<HTMLElement>;

  @ViewChild('inputEl')
  inputEl?: ElementRef<HTMLInputElement>;

  @ViewChild('virtualScroll', { static: false })
  virtualScroll?: CdkVirtualScrollViewport;

  private onChange: (value: DraftPokemon | null) => void = () => {};
  private onTouched: () => void = () => {};

  ngOnInit(): void {
    combineLatest([
      this.optionSource(),
      this.query.valueChanges.pipe(
        startWith(''),
        debounceTime(100),
        distinctUntilChanged(),
      ),
    ])
      .pipe(takeUntil(this.destroy$))
      .subscribe(([options, value]) => {
        const filtered = this.filter(options, value);
        const rows = value.trim() ? flatRows(filtered) : tierRows(filtered);
        this.scroll.setHeights(
          rows.map((row) => (row.option ? OPTION_HEIGHT : HEADING_HEIGHT)),
        );
        this.rows.next(rows);
        this.moveToStart();
      });

    this.zone.runOutsideAngular(() =>
      this.panelEl?.nativeElement.addEventListener(
        'mousemove',
        this.followPointer,
      ),
    );

    this.reposition = () => {
      if (this.isOpen) this.position();
    };
    window.addEventListener('resize', this.reposition);
    window.addEventListener('scroll', this.reposition, true);
  }

  ngOnDestroy(): void {
    clearTimeout(this.blurTimeout);
    clearTimeout(this.editTimeout);
    if (this.reposition) {
      window.removeEventListener('resize', this.reposition);
      window.removeEventListener('scroll', this.reposition, true);
    }
    this.hidePanel();
    this.destroy$.next();
    this.destroy$.complete();
  }

  writeValue(value: DraftPokemon | null): void {
    this.value = value;
    this.isEditing = false;
  }

  registerOnChange(fn: (value: DraftPokemon | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (isDisabled) this.query.disable({ emitEvent: false });
    else this.query.enable({ emitEvent: false });
  }

  get showsSelection(): boolean {
    return this.mode() === 'select' && !!this.value && !this.isEditing;
  }

  get listHeight(): string {
    return `${Math.min(this.scroll.totalHeight, MAX_LIST_HEIGHT)}px`;
  }

  isTaken(option: DraftPokemon): boolean {
    return this.takenIds().includes(option.id);
  }

  isOver(option: PokemonSearchOption): boolean {
    const max = this.maxCost();
    return max !== null && option.cost !== undefined && option.cost > max;
  }

  get currentTier(): SearchTier | null {
    return tierAt(this.rows.value, this.topIndex);
  }

  setOpen(value: boolean): void {
    if (value && this.locked()) return;
    if (value === this.isOpen) return;
    this.isOpen = value;

    if (value) {
      const panel = this.panelEl?.nativeElement;
      if (panel && this.document.contains(panel)) {
        panel.showPopover();
        this.position();
        this.moveToStart();
      }
    } else {
      this.hidePanel();
    }
  }

  private moveToStart(): void {
    const rows = this.rows.value;
    this.highlightedIndex = this.startIndex(rows);
    const top = tierStart(rows, this.highlightedIndex);
    this.topIndex = this.scroll.indexAt(
      Math.min(
        this.scroll.offsetOf(top),
        this.scroll.totalHeight - MAX_LIST_HEIGHT,
      ),
    );
    if (!this.isOpen) return;
    afterNextRender(
      () => {
        if (!this.isOpen) return;
        this.position();
        this.virtualScroll?.checkViewportSize();
        this.virtualScroll?.scrollToIndex(top, 'instant');
      },
      { injector: this.injector },
    );
  }

  private hidePanel(): void {
    const panel = this.panelEl?.nativeElement;
    if (panel?.matches(':popover-open')) panel.hidePopover();
  }

  private position(): void {
    const field = this.fieldEl?.nativeElement;
    const panel = this.panelEl?.nativeElement;
    if (!field || !panel) return;

    const rect = field.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const flip = below < MIN_PANEL_SPACE && rect.top > below;

    panel.style.width = `${rect.width}px`;
    panel.style.maxHeight = `${Math.max(
      MIN_PANEL_HEIGHT,
      (flip ? rect.top : below) - PANEL_GAP * 2,
    )}px`;

    if (flip) {
      panel.style.top = 'auto';
      panel.style.bottom = `${window.innerHeight - rect.top + PANEL_GAP}px`;
    } else {
      panel.style.bottom = 'auto';
      panel.style.top = `${rect.bottom + PANEL_GAP}px`;
    }

    const maxLeft = window.innerWidth - rect.width - VIEWPORT_MARGIN;
    panel.style.left = `${Math.max(
      VIEWPORT_MARGIN,
      Math.min(rect.left, maxLeft),
    )}px`;
  }

  onBlur(): void {
    this.blurTimeout = setTimeout(() => {
      this.setOpen(false);
      this.isEditing = false;
      this.onTouched();
    }, 200);
  }

  beginEdit(): void {
    if (this.disabled || this.locked()) return;
    this.isEditing = true;
    this.query.setValue('');
    this.editTimeout = setTimeout(() => {
      this.inputEl?.nativeElement.focus();
      this.setOpen(true);
    });
  }

  clear(): void {
    this.query.setValue('');
    this.inputEl?.nativeElement.focus();
  }

  clearSelection(event?: Event): void {
    event?.stopPropagation();
    clearTimeout(this.blurTimeout);
    this.value = null;
    this.isEditing = false;
    this.query.setValue('');
    this.onChange(null);
    this.onTouched();
    this.selectionCleared.emit();
  }

  selectOption(option: DraftPokemon): void {
    if (this.isTaken(option)) return;
    clearTimeout(this.blurTimeout);
    this.value = option;
    this.isEditing = false;
    this.setOpen(false);
    this.query.setValue('');
    this.onChange(option);
    this.onTouched();
    this.pokemonSelected.emit(option);
  }

  handleKeydown(event: KeyboardEvent): void {
    if (!this.isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter') {
        this.setOpen(true);
      }
      return;
    }

    if (event.key === 'Escape') {
      this.setOpen(false);
      this.isEditing = false;
      return;
    }

    const rows = this.rows.value;
    if (!rows.length) return;

    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const next = this.step(
          this.highlightedIndex,
          event.key === 'ArrowDown' ? 1 : -1,
        );
        if (next !== undefined) {
          this.highlightedIndex = next;
          this.scroll.reveal(next);
        }
        break;
      }
      case 'Enter': {
        event.preventDefault();
        const option = rows[this.highlightedIndex]?.option;
        if (option) this.selectOption(option);
        break;
      }
    }
  }

  private step(from: number, direction: number): number | undefined {
    const rows = this.rows.value;
    for (let i = 1; i <= rows.length; i++) {
      const index = (from + direction * i + rows.length * i) % rows.length;
      if (this.isSelectable(rows[index])) return index;
    }
    return undefined;
  }

  private readonly followPointer = (event: MouseEvent): void => {
    if (!event.movementX && !event.movementY) return;
    const option = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-index]',
    );
    const index = Number(option?.dataset['index'] ?? -1);
    const row = this.rows.value[index];
    if (!row || index === this.highlightedIndex || !this.isSelectable(row))
      return;
    this.zone.run(() => (this.highlightedIndex = index));
  };

  private isSelectable({ option }: SearchRow): boolean {
    return !!option && !this.isTaken(option);
  }

  private startIndex(rows: SearchRow[]): number {
    const fits = rows.findIndex(
      (row) =>
        !!row.tier &&
        !!row.option &&
        this.isSelectable(row) &&
        !this.isOver(row.option),
    );
    if (fits !== -1) return fits;
    return Math.max(
      rows.findIndex((row) => this.isSelectable(row)),
      0,
    );
  }

  trackByFn(index: number, item: SearchRow): string {
    return item.id;
  }

  private optionSource(): Observable<DraftPokemon[]> {
    return this.optionsInput$.pipe(
      switchMap(
        (options$) =>
          options$ ??
          this.ruleset$.pipe(
            switchMap((ruleset) =>
              ruleset ? this.dataService.getPokemonList(ruleset) : of([]),
            ),
          ),
      ),
    );
  }

  private filter(options: DraftPokemon[], value: string): DraftPokemon[] {
    const filterValue = value.trim().toLowerCase();
    if (!filterValue) return options;
    return options
      .filter((option) => option.name.toLowerCase().includes(filterValue))
      .sort((a, b) => {
        const aStartsWith = a.name.toLowerCase().startsWith(filterValue);
        const bStartsWith = b.name.toLowerCase().startsWith(filterValue);
        return aStartsWith === bStartsWith ? 0 : aStartsWith ? -1 : 1;
      });
  }
}
