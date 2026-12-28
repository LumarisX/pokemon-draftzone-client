import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  booleanAttribute,
  computed,
  contentChildren,
  forwardRef,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { SelectOptionComponent } from './select-option.component';
import { PDZ_SELECT } from './select.token';

let nextSelectId = 0;

const TYPEAHEAD_RESET = 700;
const MIN_LISTBOX_SPACE = 240;
const VIEWPORT_MARGIN = 8;
const PANEL_MAX_WIDTH = '24rem';

interface GroupRow {
  kind: 'group';
  key: string;
  group: string;
  expanded: boolean;
  count: number;
}

interface OptionRow {
  kind: 'option';
  key: SelectOptionComponent;
  option: SelectOptionComponent;
}

type SelectRow = GroupRow | OptionRow;

function gatherGroups(
  options: readonly SelectOptionComponent[],
): SelectOptionComponent[] {
  const buckets = new Map<string | undefined, SelectOptionComponent[]>();
  for (const option of options) {
    const group = option.group() || undefined;
    const bucket = buckets.get(group);
    if (bucket) bucket.push(option);
    else buckets.set(group, [option]);
  }
  return [...buckets.values()].flat();
}

@Component({
  selector: 'pdz-select',
  imports: [IconComponent, TooltipDirective],
  template: `
    <button
      #trigger
      type="button"
      class="pdz-select__trigger"
      role="combobox"
      [id]="triggerId"
      [disabled]="disabled()"
      [attr.aria-haspopup]="'listbox'"
      [attr.aria-expanded]="isOpen()"
      [attr.aria-controls]="listboxId"
      [attr.aria-activedescendant]="isOpen() ? activeId() : null"
      [attr.aria-labelledby]="ariaLabelledby()"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-invalid]="invalid() ? true : null"
      [class.pdz-select__trigger--placeholder]="!selected()"
      (click)="toggle()"
      (keydown)="onTriggerKeydown($event)"
    >
      @if (selected()?.iconUrl(); as iconUrl) {
        <img
          class="pdz-select__icon"
          [src]="iconUrl"
          alt=""
          aria-hidden="true"
          (load)="showIcon($event, true)"
          (error)="showIcon($event, false)"
        />
      }
      <span class="pdz-select__value">{{
        triggerLabel() ?? placeholder()
      }}</span>
      <pdz-icon
        class="pdz-select__arrow"
        aria-hidden="true"
        name="expand_more"
        [size]="18"
      />
    </button>

    <div #panel popover="manual" class="pdz-select__panel">
      @if (searchable()) {
        <div class="pdz-select__search">
          <pdz-icon aria-hidden="true" name="search" [size]="16" />
          <input
            #searchInput
            type="text"
            class="pdz-select__search-input"
            autocomplete="off"
            spellcheck="false"
            [placeholder]="searchPlaceholder()"
            [attr.aria-label]="searchPlaceholder()"
            [attr.aria-controls]="listboxId"
            [attr.aria-activedescendant]="activeId()"
            [value]="query()"
            (input)="onQuery($event)"
            (keydown)="onPanelKeydown($event)"
          />
        </div>
      }
      <div
        class="pdz-select__listbox"
        role="listbox"
        [id]="listboxId"
        [attr.aria-labelledby]="ariaLabelledby() ?? triggerId"
      >
        @for (row of rows(); track row.key; let i = $index) {
          @if (row.kind === "group") {
            @if (collapsibleGroups() && !searching()) {
              <div
                class="pdz-select__group pdz-select__group--toggle"
                role="option"
                aria-selected="false"
                [id]="optionId(i)"
                [attr.aria-expanded]="row.expanded"
                [class.pdz-select__group--active]="i === activeIndex()"
                (click)="toggleGroup(row.group)"
                (mouseenter)="activeIndex.set(i)"
              >
                <pdz-icon
                  class="pdz-select__group-chevron"
                  [class.pdz-select__group-chevron--open]="row.expanded"
                  aria-hidden="true"
                  name="chevron_right"
                  [size]="16"
                />
                <span class="pdz-select__group-name">{{ row.group }}</span>
                @if (!row.expanded) {
                  <span class="pdz-select__group-count">{{ row.count }}</span>
                }
              </div>
            } @else {
              <p class="pdz-select__group" role="presentation">
                {{ row.group }}
              </p>
            }
          } @else {
            <div
              class="pdz-select__option"
              role="option"
              [id]="optionId(i)"
              [attr.aria-selected]="row.option.value() === value()"
              [attr.aria-disabled]="row.option.disabled() ? true : null"
              [attr.aria-description]="
                descriptions() === 'help' ? row.option.description() : null
              "
              [class.pdz-select__option--active]="i === activeIndex()"
              [class.pdz-select__option--selected]="
                row.option.value() === value()
              "
              [class.pdz-select__option--disabled]="row.option.disabled()"
              (click)="pick(i)"
              (mouseenter)="activeIndex.set(i)"
            >
              @if (row.option.iconUrl(); as iconUrl) {
                <img
                  class="pdz-select__icon"
                  [src]="iconUrl"
                  alt=""
                  aria-hidden="true"
                  (load)="showIcon($event, true)"
                  (error)="showIcon($event, false)"
                />
              }
              <span class="pdz-select__option-text">
                <span class="pdz-select__option-label">{{
                  row.option.label()
                }}</span>
                @if (descriptions() === "inline" && row.option.description(); as description) {
                  <span class="pdz-select__option-description">{{
                    description
                  }}</span>
                }
              </span>
              @if (descriptions() === "help" && row.option.description(); as description) {
                <span
                  class="pdz-select__option-help"
                  aria-hidden="true"
                  pdzTooltipPosition="right"
                  [pdzTooltip]="description"
                  (click)="$event.stopPropagation()"
                >
                  <pdz-icon name="help" [size]="14" />
                </span>
              }
              @if (row.option.value() === value()) {
                <pdz-icon aria-hidden="true" name="check" [size]="16" />
              }
            </div>
          }
        }
        @if (!rows().length) {
          <p class="pdz-select__empty">
            {{ query() ? "No matches" : "No options" }}
          </p>
        }
      </div>
    </div>
  `,
  styleUrl: './select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: PDZ_SELECT, useExisting: forwardRef(() => SelectComponent) },
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
  ],
  host: {
    class: 'pdz-select',
    '[attr.data-size]': 'size()',
    '[class.pdz-select--open]': 'isOpen()',
    '[class.pdz-select--disabled]': 'disabled()',
    '[class.pdz-select--invalid]': 'invalid()',
  },
})
export class SelectComponent implements ControlValueAccessor {
  value = model<unknown>(undefined);
  size = input<'sm' | 'md'>('md');
  placeholder = input('Select…');
  disabled = model(false);
  invalid = input(false, { transform: booleanAttribute });
  searchable = input(false, { transform: booleanAttribute });
  searchPlaceholder = input('Search…');
  showGroupInTrigger = input(true, { transform: booleanAttribute });
  collapsibleGroups = input(false, { transform: booleanAttribute });
  openGroups = input<'first' | 'all'>('first');
  descriptions = input<'inline' | 'help'>('inline');
  ariaLabel = input<string | undefined>(undefined, { alias: 'aria-label' });
  ariaLabelledby = input<string | undefined>(undefined, {
    alias: 'aria-labelledby',
  });

  private readonly id = nextSelectId++;
  protected readonly triggerId = `pdz-select-trigger-${this.id}`;
  protected readonly listboxId = `pdz-select-listbox-${this.id}`;

  private readonly projected = contentChildren(SelectOptionComponent, {
    descendants: true,
  });
  private readonly trigger =
    viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel =
    viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly searchInput =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly isOpen = signal(false);
  protected readonly activeIndex = signal(-1);
  protected readonly query = signal('');

  protected readonly options = computed(() =>
    this.projected().filter((option) => option.owner === this),
  );

  protected readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const options = this.options();
    if (!query) return options;
    return options.filter((option) =>
      [
        option.label(),
        option.fullLabel(),
        option.description(),
        option.group(),
      ].some((text) => text?.toLowerCase().includes(query)),
    );
  });

  protected readonly searching = computed(() => !!this.query().trim());

  private readonly expandedGroups = signal<ReadonlySet<string> | null>(null);

  protected readonly rows = computed<SelectRow[]>(() => {
    const collapsing = this.collapsibleGroups() && !this.searching();
    const expanded = this.expandedGroups();
    const rows: SelectRow[] = [];
    let current: GroupRow | undefined;
    for (const option of gatherGroups(this.filtered())) {
      const group = option.group();
      if (group && group !== current?.group) {
        current = {
          kind: 'group',
          key: `group:${group}`,
          group,
          expanded: !collapsing || !!expanded?.has(group),
          count: 0,
        };
        rows.push(current);
      } else if (!group) {
        current = undefined;
      }
      if (current) current.count++;
      if (!current || current.expanded) {
        rows.push({ kind: 'option', key: option, option });
      }
    }
    return rows;
  });

  protected readonly selected = computed(() =>
    this.options().find((option) => option.value() === this.value()),
  );

  protected readonly triggerLabel = computed(() => {
    const option = this.selected();
    if (!option) return null;
    const fullLabel = option.fullLabel();
    if (fullLabel) return fullLabel;
    const group = option.group();
    return group && this.showGroupInTrigger()
      ? `${group} · ${option.label()}`
      : option.label();
  });

  protected readonly activeId = computed(() =>
    this.activeIndex() >= 0 ? this.optionId(this.activeIndex()) : null,
  );

  private readonly document = inject(DOCUMENT);
  private typeahead = '';
  private typeaheadTimer?: ReturnType<typeof setTimeout>;
  private onChange: (value: unknown) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    const onPointerDown = (event: Event) => {
      if (!this.isOpen()) return;
      const target = event.target as Node;
      if (
        this.trigger().nativeElement.contains(target) ||
        this.panel().nativeElement.contains(target)
      ) {
        return;
      }
      this.close();
    };
    const reposition = () => {
      if (this.isOpen()) this.position();
    };

    this.document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);

    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
      clearTimeout(this.typeaheadTimer);
    });
  }

  writeValue(value: unknown) {
    this.value.set(value);
  }

  registerOnChange(fn: (value: unknown) => void) {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean) {
    this.disabled.set(isDisabled);
  }

  protected optionId(index: number) {
    return `pdz-select-option-${this.id}-${index}`;
  }

  protected showIcon(event: Event, loaded: boolean): void {
    (event.target as HTMLElement).style.visibility = loaded ? '' : 'hidden';
  }

  protected toggle() {
    if (this.isOpen()) {
      this.close();
    } else {
      this.openList();
    }
  }

  protected openList() {
    if (this.disabled() || this.isOpen()) return;
    this.query.set('');
    this.expandDefaults();
    this.isOpen.set(true);
    this.panel().nativeElement.showPopover();
    this.position();
    this.syncActiveToSelection();
    this.scrollActiveIntoView();

    if (this.searchable()) {
      queueMicrotask(() => this.searchInput()?.nativeElement.focus());
    }
  }

  protected close() {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.panel().nativeElement.hidePopover();
    this.query.set('');
    this.onTouched();
  }

  protected toggleGroup(group: string) {
    this.setGroupExpanded(group, !this.expandedGroups()?.has(group));
  }

  private setGroupExpanded(group: string, expanded: boolean) {
    const next = new Set(this.expandedGroups() ?? []);
    if (expanded) next.add(group);
    else next.delete(group);
    this.expandedGroups.set(next);
  }

  private expandDefaults() {
    if (!this.collapsibleGroups()) return;
    const groups = [
      ...new Set(this.options().flatMap((option) => option.group() ?? [])),
    ];
    const defaults = this.openGroups() === 'all' ? groups : groups.slice(0, 1);
    const next = new Set(this.expandedGroups() ?? defaults);
    const selectedGroup = this.selected()?.group();
    if (selectedGroup) next.add(selectedGroup);
    this.expandedGroups.set(next);
  }

  private rowIndexOf(option: SelectOptionComponent) {
    return this.rows().findIndex(
      (row) => row.kind === 'option' && row.option === option,
    );
  }

  private expandActiveGroup(expanded: boolean) {
    const row = this.rows()[this.activeIndex()];
    if (row?.kind !== 'group' || !this.collapsibleGroups() || this.searching()) {
      return false;
    }
    this.setGroupExpanded(row.group, expanded);
    return true;
  }

  protected pick(index: number) {
    const row = this.rows()[index];
    if (row?.kind === 'group') {
      if (this.collapsibleGroups() && !this.searching()) {
        this.toggleGroup(row.group);
      }
      return;
    }
    const option = row?.option;
    if (!option || option.disabled()) return;
    this.value.set(option.value());
    this.onChange(option.value());
    this.close();
    this.trigger().nativeElement.focus();
  }

  protected onQuery(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
    this.activeIndex.set(this.step(-1, 1) ?? -1);
    this.scrollActiveIntoView();
    this.position();
  }

  protected onPanelKeydown(event: KeyboardEvent) {
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        this.close();
        this.trigger().nativeElement.focus();
        return;
      case 'Tab':
        this.close();
        return;
      case 'Enter':
        event.preventDefault();
        this.pick(this.activeIndex());
        return;
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const next = this.step(
          this.activeIndex(),
          event.key === 'ArrowDown' ? 1 : -1,
        );
        if (next !== undefined) this.activeIndex.set(next);
        this.scrollActiveIntoView();
        return;
      }
      case 'ArrowRight':
      case 'ArrowLeft':
        if (this.expandActiveGroup(event.key === 'ArrowRight')) {
          event.preventDefault();
        }
        return;
    }
  }

  private syncActiveToSelection() {
    const selected = this.selected();
    const selectedIndex = selected ? this.rowIndexOf(selected) : -1;
    this.activeIndex.set(
      selectedIndex >= 0 ? selectedIndex : (this.step(-1, 1) ?? -1),
    );
  }

  protected onTriggerKeydown(event: KeyboardEvent) {
    const key = event.key;

    if (!this.isOpen()) {
      if (
        key === 'ArrowDown' ||
        key === 'ArrowUp' ||
        key === 'Enter' ||
        key === ' '
      ) {
        event.preventDefault();
        this.openList();
      }
      return;
    }

    switch (key) {
      case 'Escape':
        event.preventDefault();
        this.close();
        return;
      case 'Tab':
        this.close();
        return;
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.pick(this.activeIndex());
        return;
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const next = this.step(
          this.activeIndex(),
          key === 'ArrowDown' ? 1 : -1,
        );
        if (next !== undefined) this.activeIndex.set(next);
        this.scrollActiveIntoView();
        return;
      }
      case 'ArrowRight':
      case 'ArrowLeft':
        if (this.expandActiveGroup(key === 'ArrowRight')) {
          event.preventDefault();
        }
        return;
      case 'Home':
      case 'End': {
        event.preventDefault();
        const next =
          key === 'Home'
            ? this.step(-1, 1)
            : this.step(this.rows().length, -1);
        if (next !== undefined) this.activeIndex.set(next);
        this.scrollActiveIntoView();
        return;
      }
    }

    if (
      !this.searchable() &&
      key.length === 1 &&
      !event.metaKey &&
      !event.ctrlKey
    ) {
      this.search(key);
    }
  }

  private search(key: string) {
    clearTimeout(this.typeaheadTimer);
    this.typeahead += key.toLowerCase();
    this.typeaheadTimer = setTimeout(() => {
      this.typeahead = '';
    }, TYPEAHEAD_RESET);

    const match = this.filtered().find(
      (option) =>
        !option.disabled() &&
        option.label().toLowerCase().startsWith(this.typeahead),
    );
    if (!match) return;
    const group = match.group();
    if (group && this.collapsibleGroups()) this.setGroupExpanded(group, true);
    this.activeIndex.set(this.rowIndexOf(match));
    this.scrollActiveIntoView();
  }

  private navigable(row: SelectRow) {
    return row.kind === 'group'
      ? this.collapsibleGroups() && !this.searching()
      : !row.option.disabled();
  }

  private step(from: number, direction: number) {
    const rows = this.rows();
    if (!rows.length) return undefined;
    for (let i = 1; i <= rows.length; i++) {
      const index = (from + direction * i + rows.length * i) % rows.length;
      if (this.navigable(rows[index])) return index;
    }
    return undefined;
  }

  private scrollActiveIntoView() {
    queueMicrotask(() => {
      const index = this.activeIndex();
      if (index < 0) return;
      this.document
        .getElementById(this.optionId(index))
        ?.scrollIntoView({ block: 'nearest' });
    });
  }

  private position() {
    const trigger = this.trigger().nativeElement.getBoundingClientRect();
    const listbox = this.panel().nativeElement;
    const below = window.innerHeight - trigger.bottom;
    const flip = below < MIN_LISTBOX_SPACE && trigger.top > below;

    listbox.style.minWidth = `${trigger.width}px`;
    listbox.style.left = '0';
    listbox.style.maxWidth = `min(max(${trigger.width}px, ${PANEL_MAX_WIDTH}), ${window.innerWidth - VIEWPORT_MARGIN * 2}px)`;
    listbox.style.maxHeight = `${Math.max(120, (flip ? trigger.top : below) - 16)}px`;

    const width = listbox.getBoundingClientRect().width;
    const maxLeft = window.innerWidth - width - VIEWPORT_MARGIN;
    listbox.style.left = `${Math.max(VIEWPORT_MARGIN, Math.min(trigger.left, maxLeft))}px`;

    if (flip) {
      listbox.style.top = 'auto';
      listbox.style.bottom = `${window.innerHeight - trigger.top + 4}px`;
    } else {
      listbox.style.bottom = 'auto';
      listbox.style.top = `${trigger.bottom + 4}px`;
    }
  }
}
