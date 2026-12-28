import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  type Nature,
  points,
  type PokemonSet,
  type Stat,
  STATS,
  toID,
  withMove,
  withNature,
  withPoints,
} from '@pdz/sets';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { type SpreadId, spreadFor, SPREADS } from '../calc/spreads';
import { MatchupStore } from '../state/matchup-store';
import { NaturePickerComponent } from './nature-picker.component';
import { TeraPickerComponent } from './tera-picker.component';

@Component({
  selector: 'pdz-opponent-set-editor',
  imports: [
    FieldComponent,
    InputDirective,
    NaturePickerComponent,
    SelectComponent,
    SelectOptionComponent,
    TeraPickerComponent,
  ],
  templateUrl: './opponent-set-editor.component.html',
  styleUrl: './opponent-set-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OpponentSetEditorComponent {
  readonly index = input.required<number>();

  protected readonly builder = inject(MatchupStore);
  protected readonly rules = this.builder.team.statRules;
  protected readonly spreads = SPREADS;

  protected readonly row = computed(() => this.builder.rows()[this.index()]);
  protected readonly set = computed(() => this.row()?.set);
  protected readonly abilities = computed(() =>
    (this.row()?.species?.abilities ?? []).map((name) => ({
      id: toID(name),
      name,
    })),
  );
  protected readonly ability = computed(() => {
    const set = this.set();
    return (set && this.builder.foeFighter(set)?.ability) ?? '';
  });
  protected readonly items = computed(() => {
    const items = this.builder.items();
    const id = this.set()?.item;
    if (!id || items.some((item) => item.id === id)) return items;
    const name = this.builder.team.names().item(id);
    return [{ id, name, desc: '', pngId: '' }, ...items];
  });
  protected readonly learnset = computed(() =>
    [
      ...(this.builder.learnsets().get(this.row()?.species?.learnsetId ?? '') ??
        []),
    ].sort((a, b) => a.name.localeCompare(b.name)),
  );

  protected readonly spread = computed(() => {
    const set = this.set();
    return (set && this.builder.foeSpread(set)) ?? 'custom';
  });

  protected readonly stats = computed(() => {
    const set = this.set();
    const totals = set && this.builder.foeFighter(set)?.stats;
    if (!totals) return [];
    const spent = points(set, this.rules());
    return STATS.map((stat) => ({
      ...stat,
      points: spent[stat.id],
      total: totals[stat.id],
    }));
  });

  protected patch(change: Partial<PokemonSet>): void {
    this.update((set) => ({ ...set, ...change }));
  }

  protected setSpread(spread: unknown): void {
    const base = this.row()?.species?.baseStats;
    if (!base || spread === 'custom') return;
    this.patch(spreadFor(spread as SpreadId, base, this.rules()));
  }

  protected setNature(nature: Nature): void {
    this.update((set) => withNature(set, nature.boost, nature.drop));
  }

  protected setMove(slot: number, id: unknown): void {
    this.update((set) => {
      const others = {
        ...set,
        moves: set.moves.map((move) => (id && move === id ? null : move)),
      };
      return withMove(others, slot, (id as string) || null);
    });
  }

  protected setPoints(stat: Stat, value: number): void {
    if (Number.isNaN(value)) return;
    this.update((set) => withPoints(set, this.rules(), stat, value));
  }

  private update(change: (set: PokemonSet) => PokemonSet): void {
    this.builder.updateFoe(this.index(), change);
  }
}
