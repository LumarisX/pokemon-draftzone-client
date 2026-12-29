import { Clipboard } from '@angular/cdk/clipboard';
import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { SetStatsComponent } from '@pdz/features/teambuilder/ui/set-stats.component';
import {
  exportSet,
  getStatSystem,
  importSetInto,
  isNeutralNature,
  type Nature,
  type PokemonSet,
  setNature,
  type Stat,
  STATS,
  TERATYPES,
  toID,
  withMove,
  withNature,
  withoutMove,
} from '@pdz/sets';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { TypeGridComponent } from '@pdz/shared/inputs/type-grid/type-grid.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { NatureGridComponent } from '@pdz/shared/widgets/set-editor/nature-grid.component';
import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { ChoiceListComponent } from './choice-list.component';
import { MoveTableComponent } from './move-table.component';
import { SetBuilderData, type SetChoices } from './set-builder.data';
import { StatDamageComponent } from './stat-damage.component';

type Part = 'move' | 'item' | 'ability' | 'nature' | 'tera' | 'stat';

interface Loaded {
  readonly choices: SetChoices | null;
  readonly error: string | null;
}

interface PartRow {
  readonly key: string;
  readonly part: Part;
  readonly slot: number;
  readonly label: string;
  readonly value: string;
  readonly none: string;
}

const LOADING: Loaded = { choices: null, error: null };

@Component({
  selector: 'pdz-set-builder',
  imports: [
    ButtonComponent,
    ChoiceListComponent,
    EmptyStateComponent,
    FieldComponent,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
    MoveTableComponent,
    NatureGridComponent,
    NgTemplateOutlet,
    PokemonTypeComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SetStatsComponent,
    SkeletonLayoutComponent,
    SlideToggleComponent,
    SpriteComponent,
    StatDamageComponent,
    TypeGridComponent,
  ],
  templateUrl: './set-builder.component.html',
  styleUrl: './set-builder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()' },
})
export class SetBuilderComponent {
  readonly set = model.required<PokemonSet>();
  readonly ruleset = input.required<string>();
  readonly compact = input(false, { transform: booleanAttribute });
  readonly opponents = input<readonly PokemonSet[]>([]);

  private readonly data = inject(SetBuilderData);
  private readonly clipboard = inject(Clipboard);
  private readonly toasts = inject(ToastService);

  private readonly attempt = signal(0);
  private readonly id = computed(() => this.set().id);
  private readonly loaded = toSignal(
    combineLatest([
      toObservable(this.id),
      toObservable(this.ruleset),
      toObservable(this.attempt),
    ]).pipe(
      switchMap(([id, ruleset]) =>
        this.data.choicesFor(id, ruleset).pipe(
          map((choices): Loaded => ({ choices, error: null })),
          catchError((error) =>
            of<Loaded>({
              choices: null,
              error: apiErrorMessage(error, 'This Pokémon did not come back.'),
            }),
          ),
          startWith(LOADING),
        ),
      ),
    ),
    { initialValue: LOADING },
  );

  protected readonly error = computed(() => this.loaded().error);
  protected readonly choices = computed(() => this.loaded().choices);
  protected readonly species = computed(() => this.choices()?.species);
  protected readonly rules = computed(() => {
    const species = this.species();
    return species ? getStatSystem(species.statSystem) : null;
  });

  protected readonly part = linkedSignal<string, string>({
    source: this.id,
    computation: () => 'move0',
  });
  protected readonly slot = linkedSignal<string, number>({
    source: this.id,
    computation: () => 0,
  });
  protected readonly picking = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => false,
  });
  protected readonly text = signal('');
  protected readonly textError = signal<string | null>(null);

  protected readonly noKos = () => [];
  protected readonly teraTypes = TERATYPES;

  protected readonly ability = computed(
    () => this.set().ability ?? toID(this.species()?.abilities[0] ?? ''),
  );
  protected readonly calcSet = computed(() => ({
    ...this.set(),
    ability: this.ability(),
  }));
  protected readonly items = computed(() =>
    (this.species()?.items ?? []).map(({ id, name, desc }) => ({
      id,
      name,
      description: desc,
    })),
  );
  protected readonly abilities = computed(() =>
    (this.species()?.abilities ?? []).map((name) => ({ id: toID(name), name })),
  );
  protected readonly slots = computed(() =>
    this.set().moves.map((id, slot) => ({
      slot,
      id,
      move: this.choices()?.moves.find((move) => move.id === id),
    })),
  );
  protected readonly rows = computed<PartRow[]>(() => {
    const set = this.set();
    const row = (
      part: Part,
      label: string,
      value: string | undefined,
      none = 'None',
    ): PartRow => ({
      key: part,
      part,
      slot: 0,
      label,
      value: value ?? '',
      none,
    });
    const named = (
      options: readonly { id: string; name: string }[],
      id: string | undefined,
    ) => options.find((option) => option.id === id)?.name ?? id;
    return [
      ...this.slots().map(({ slot, id, move }): PartRow => ({
        key: `move${slot}`,
        part: 'move',
        slot,
        label: `Move ${slot + 1}`,
        value: move?.name ?? id ?? '',
        none: 'Choose a move',
      })),
      row('item', 'Item', named(this.items(), set.item), 'No item'),
      row('ability', 'Ability', named(this.abilities(), this.ability())),
      row('nature', 'Nature', set.nature, 'Serious'),
      row('tera', 'Tera Type', set.teraType, 'No Tera'),
    ];
  });

  private readonly statRows = STATS.map(({ id, full }) => ({
    key: `stat-${id}`,
    part: 'stat' as const,
    slot: 0,
    label: full,
    value: '',
    none: '',
    stat: id,
  }));
  protected readonly stat = computed<Stat | null>(
    () => this.statRows.find(({ key }) => key === this.part())?.stat ?? null,
  );
  protected readonly shown = computed<PartRow>(() => {
    const stat = this.statRows.find(({ key }) => key === this.part());
    if (stat) return stat;
    const rows = this.rows();
    return rows.find(({ key }) => key === this.part()) ?? rows[0];
  });
  protected readonly fieldRows = computed(() =>
    this.rows().filter(({ part }) =>
      ['item', 'ability', 'nature', 'tera'].includes(part),
    ),
  );
  protected readonly tilt = computed(() => {
    const nature = setNature(this.set());
    if (!nature || isNeutralNature(nature)) return null;
    const nameOf = (stat: Stat) =>
      STATS.find(({ id }) => id === stat)?.name ?? '';
    return { up: nameOf(nature.boost), down: nameOf(nature.drop) };
  });

  protected readonly about = computed(() => {
    const { level, happiness, gender, shiny, nickname } = this.set();
    return [
      nickname && `“${nickname}”`,
      `Level ${level}`,
      gender === 'M' ? 'Male' : gender === 'F' ? 'Female' : '',
      shiny ? 'Shiny' : '',
      happiness < 255 ? `Happiness ${happiness}` : '',
    ]
      .filter(Boolean)
      .join(', ');
  });

  protected show(row: PartRow): void {
    this.picking.set(this.part() !== row.key || !this.picking());
    this.part.set(row.key);
    if (row.part === 'move') this.slot.set(row.slot);
  }

  protected showStat(stat: Stat): void {
    this.show(this.statRows.find((row) => row.stat === stat)!);
  }

  protected choose(change: Partial<PokemonSet>): void {
    this.patch(change);
    this.picking.set(false);
  }

  protected clearSlot(slot: number): void {
    this.set.update((set) => withMove(set, slot, null));
    this.slot.set(slot);
    this.part.set(`move${slot}`);
  }

  protected retry(): void {
    this.attempt.update((count) => count + 1);
  }

  protected change(update: (set: PokemonSet) => PokemonSet): void {
    this.set.update(update);
  }

  protected patch(change: Partial<PokemonSet>): void {
    this.set.update((set) => ({ ...set, ...change }));
  }

  protected setNature(nature: Nature): void {
    this.set.update((set) => withNature(set, nature.boost, nature.drop));
    this.picking.set(false);
  }

  protected setMove(id: string): void {
    const slot = this.slot();
    if (this.set().moves[slot] === id) {
      this.set.update((set) => withMove(set, slot, null));
      return;
    }
    this.set.update((set) => withMove(withoutMove(set, id), slot, id));
    const next = this.set().moves.indexOf(null);
    if (next < 0) {
      this.picking.set(false);
      return;
    }
    this.slot.set(next);
    if (this.part().startsWith('move')) this.part.set(`move${next}`);
  }

  protected setNumber(
    field: 'level' | 'happiness',
    box: HTMLInputElement,
    least: number,
    most: number,
  ): void {
    const typed = Math.trunc(box.valueAsNumber);
    const value = Number.isNaN(typed)
      ? this.set()[field]
      : Math.min(Math.max(typed, least), most);
    box.value = `${value}`;
    this.patch({ [field]: value });
  }

  protected import(menu: MenuComponent): void {
    const rules = this.rules();
    const set = rules && importSetInto(this.text(), rules);
    if (!set) {
      this.textError.set('Paste a set first.');
      return;
    }
    if (set.id !== this.set().id) {
      this.textError.set('That set is for a different Pokémon.');
      return;
    }
    this.set.set(set);
    this.text.set('');
    this.textError.set(null);
    menu.close();
  }

  protected copy(): void {
    const rules = this.rules();
    if (!rules) return;
    const text = exportSet({ ...this.set(), ability: this.ability() }, rules, {
      species: () => this.species()?.name ?? this.set().id,
      move: (id) => this.choices()?.moves.find((m) => m.id === id)?.name ?? id,
      item: (id) => this.items().find((item) => item.id === id)?.name ?? id,
      ability: (id) => this.abilities().find((a) => a.id === id)?.name ?? id,
    });
    if (this.clipboard.copy(text)) this.toasts.success('Set copied.');
    else this.toasts.error('Could not copy the set.');
  }
}
