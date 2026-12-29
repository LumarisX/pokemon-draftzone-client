import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  inject,
  input,
  output,
  TemplateRef,
} from '@angular/core';
import {
  clampPoints,
  isNeutralNature,
  MAX_IV,
  points,
  type PokemonSet,
  setNature,
  setStats,
  spentPoints,
  type Stat,
  STATS,
  type StatsTable,
  type StatSystem,
  withIv,
  withMove,
  withoutMove,
  withPoints,
} from '@pdz/sets';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { type SetChange, SetFieldsComponent } from './set-fields.component';
import { type PickerGroup, SetPickerComponent } from './set-picker.component';
import { type SpreadId, spreadFor, spreadOf, SPREADS } from './spreads';

@Directive({ selector: 'ng-template[pdzSetStat]' })
export class SetStatDirective {
  readonly heading = input.required<string>({ alias: 'pdzSetStat' });
  readonly template = inject<TemplateRef<{ $implicit: Stat }>>(TemplateRef);
}

@Directive({ selector: 'ng-template[pdzSetMove]' })
export class SetMoveDirective {
  readonly template = inject<TemplateRef<{ $implicit: number }>>(TemplateRef);
}

@Component({
  selector: 'pdz-set-editor',
  imports: [
    InputDirective,
    NgTemplateOutlet,
    SelectComponent,
    SelectOptionComponent,
    SetFieldsComponent,
    SetPickerComponent,
  ],
  templateUrl: './set-editor.component.html',
  styleUrl: './set-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'group', '[attr.aria-label]': 'label()' },
})
export class SetEditorComponent {
  readonly set = input.required<PokemonSet>();
  readonly rules = input.required<StatSystem>();
  readonly base = input.required<StatsTable>();
  readonly items = input.required<readonly PickerGroup[]>();
  readonly abilities = input.required<readonly PickerGroup[]>();
  readonly moves = input.required<readonly PickerGroup[]>();
  readonly label = input('Set');
  readonly ability = input<string | undefined>();
  readonly totals = input<StatsTable | undefined>();
  readonly spread = input<SpreadId | null | undefined>();
  readonly tera = input(true, { transform: booleanAttribute });
  readonly teraLabel = input('Tera Type');
  readonly teraOptional = input(false, { transform: booleanAttribute });
  readonly noMove = input('No Move');
  readonly changed = output<SetChange>();

  protected readonly statSlot = contentChild(SetStatDirective);
  protected readonly moveSlot = contentChild(SetMoveDirective);
  protected readonly spreads = SPREADS;
  protected readonly maxIv = MAX_IV;

  protected readonly rows = computed(() => {
    const set = this.set();
    const rules = this.rules();
    const base = this.base();
    const totals = this.totals() ?? setStats(set, rules, base);
    const spent = points(set, rules);
    const nature = setNature(set);
    const tilted = !!nature && !isNeutralNature(nature);
    return STATS.map((stat) => ({
      ...stat,
      base: base[stat.id],
      iv: set.ivs[stat.id],
      points: spent[stat.id],
      total: totals[stat.id],
      raised: tilted && nature.boost === stat.id,
      lowered: tilted && nature.drop === stat.id,
    }));
  });
  protected readonly left = computed(
    () => this.rules().total - spentPoints(this.set(), this.rules()),
  );
  protected readonly shownSpread = computed(() => {
    const given = this.spread();
    return (
      (given === undefined
        ? spreadOf(this.set(), this.base(), this.rules())
        : given) ?? 'custom'
    );
  });

  protected count(amount: number): string {
    const { pointLabel } = this.rules();
    return `${amount} ${pointLabel}${amount === 1 ? '' : 's'}`;
  }

  protected setSpread(id: unknown): void {
    if (id === 'custom') return;
    const change = spreadFor(id as SpreadId, this.base(), this.rules());
    this.changed.emit((set) => ({ ...set, ...change }));
  }

  protected setPoints(stat: Stat, box: HTMLInputElement, settle = false): void {
    const rules = this.rules();
    const value = clampPoints(box.valueAsNumber || 0, rules);
    this.changed.emit((set) => withPoints(set, rules, stat, value));
    if (settle) box.value = `${value}`;
  }

  protected setIv(stat: Stat, box: HTMLInputElement, settle = false): void {
    const typed = Math.trunc(box.valueAsNumber || 0);
    const value = Math.min(Math.max(typed, 0), MAX_IV);
    this.changed.emit((set) => withIv(set, stat, value));
    if (settle) box.value = `${value}`;
  }

  protected setMove(slot: number, id: string | null): void {
    this.changed.emit((set) =>
      withMove(id ? withoutMove(set, id) : set, slot, id),
    );
  }
}
