import { Clipboard } from '@angular/cdk/clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { type PokemonSet, type Stat, STATS } from '@pdz/sets';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { PokemonSearchComponent } from '@pdz/shared/dropdowns/pokemon-search/pokemon-search.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import {
  SetEditorComponent,
  SetMoveDirective,
  SetStatDirective,
} from '@pdz/shared/widgets/set-editor/set-editor.component';
import { StepperComponent } from '@pdz/shared/inputs/stepper/stepper.component';
import type { PickerGroup } from '@pdz/shared/widgets/set-editor/set-picker.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { BehaviorSubject } from 'rxjs';
import type {
  BoostId,
  CalcMove,
  CalcPokemon,
  SideIndex,
  StatusId,
} from '../calc/calc.models';
import { CalcStore } from '../state/calc-store';

const STATUSES: readonly { readonly id: StatusId; readonly name: string }[] = [
  { id: '', name: 'Healthy' },
  { id: 'brn', name: 'Burned' },
  { id: 'par', name: 'Paralyzed' },
  { id: 'psn', name: 'Poisoned' },
  { id: 'tox', name: 'Badly Poisoned' },
  { id: 'slp', name: 'Asleep' },
  { id: 'frz', name: 'Frozen' },
];

const STAGES = Array.from({ length: 13 }, (_, step) => 6 - step);
const MOST_TOXIC = 15;

function whole(box: HTMLInputElement): number | null {
  const typed = Math.trunc(box.valueAsNumber);
  return Number.isNaN(typed) ? null : typed;
}

function between(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most);
}

@Component({
  selector: 'pdz-calc-pokemon',
  imports: [
    ButtonComponent,
    CardComponent,
    ChipComponent,
    FieldComponent,
    FormsModule,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
    PokemonSearchComponent,
    PokemonTypeComponent,
    SelectComponent,
    SelectOptionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SetEditorComponent,
    SetMoveDirective,
    SetStatDirective,
    SlideToggleComponent,
    StepperComponent,
  ],
  templateUrl: './calc-pokemon.component.html',
  styleUrl: './calc-pokemon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalcPokemonComponent {
  readonly side = input.required<SideIndex>();

  protected readonly store = inject(CalcStore);
  private readonly clipboard = inject(Clipboard);
  private readonly toasts = inject(ToastService);
  private readonly setsMenu = viewChild<MenuComponent>('setsMenu');

  protected readonly statuses = STATUSES;
  protected readonly stages = STAGES;
  protected readonly mostToxic = MOST_TOXIC;
  protected readonly allStats = STATS;
  protected readonly options$ = new BehaviorSubject<DraftPokemon[]>([]);
  protected readonly text = signal('');
  protected readonly textError = signal<string | null>(null);

  protected readonly engine = computed(() => this.store.engine()!);
  protected readonly pokemon = computed(
    () => this.store.state().pokemon[this.side()],
  );
  protected readonly species = computed<DraftPokemon | null>(() => {
    const id = this.pokemon()?.id;
    return id ? { id, name: this.engine().nameOf('species', id) } : null;
  });

  protected readonly set = computed(() => {
    const pokemon = this.pokemon();
    return pokemon && this.engine().toSet(pokemon);
  });
  protected readonly edited = computed(() => {
    const pokemon = this.pokemon();
    return (
      !!pokemon &&
      (!!pokemon.types || Object.keys(pokemon.baseStats).length > 0)
    );
  });
  protected readonly totals = computed(() => {
    const pokemon = this.pokemon();
    if (!pokemon) return undefined;
    const stats = this.engine().stats(pokemon);
    const { atk, def, spa, spd, spe } = pokemon.boosts;
    const boosted = (value: number, stages: number) =>
      this.engine().boostedStat(value, stages);
    return {
      hp: stats.hp,
      atk: boosted(stats.atk, atk),
      def: boosted(stats.def, def),
      spa: boosted(stats.spa, spa),
      spd: boosted(stats.spd, spd),
      spe: boosted(stats.spe, spe),
    };
  });
  protected readonly maxHp = computed(() => this.totals()?.hp ?? 1);
  protected readonly hp = computed(() => this.pokemon()?.hp ?? this.maxHp());
  protected readonly hpPercent = computed(
    () => Math.round((this.hp() / this.maxHp()) * 1000) / 10,
  );

  protected readonly abilityGroups = computed<PickerGroup[]>(() => {
    const id = this.pokemon()?.id;
    if (!id) return [];
    const own = this.engine().abilitiesOf(id);
    const ids = new Set(own.map((ability) => ability.id));
    return [
      { label: this.engine().nameOf('species', id), options: own },
      {
        label: 'Other Abilities',
        options: this.engine().abilities.filter(
          (ability) => !ids.has(ability.id),
        ),
      },
    ];
  });
  protected readonly itemGroups = computed<PickerGroup[]>(() => [
    { label: null, options: this.engine().items },
  ]);
  protected readonly moveGroups = computed<PickerGroup[]>(() => {
    const id = this.pokemon()?.id;
    if (!id) return [];
    const learned = this.store.learns(id);
    const options = this.engine().moves.map((move) => ({
      id: move.id,
      name: move.name,
      type: move.type,
      icon: move.category.toLowerCase(),
      note: move.power > 1 ? `${move.power}` : '',
    }));
    if (!learned) return [{ label: null, options }];
    return [
      {
        label: 'Learnable Moves',
        options: options.filter((move) => learned.has(move.id)),
      },
      {
        label: 'Other Moves',
        options: options.filter((move) => !learned.has(move.id)),
      },
    ];
  });

  protected readonly slots = computed(() => {
    const pokemon = this.pokemon();
    if (!pokemon) return [];
    return pokemon.moves.map((move, slot) => {
      const entry = this.engine().move(move.id);
      const zMove = this.engine().zMoveFor(pokemon, move);
      const used = (move.zMove && zMove) || entry;
      return {
        slot,
        move,
        entry,
        zMove,
        type: move.type ?? used?.type ?? '',
        category: move.category ?? used?.category ?? '',
        power: move.power ?? used?.power ?? 0,
        hits: move.zMove && zMove ? [] : (entry?.hits ?? []),
      };
    });
  });

  constructor() {
    effect(() => this.options$.next([...this.engine().species]));
  }

  protected patch(change: Partial<CalcPokemon>): void {
    this.store.patch(this.side(), change);
  }

  protected patchMove(slot: number, change: Partial<CalcMove>): void {
    this.store.patchMove(this.side(), slot, change);
  }

  protected setPower(slot: number, box: HTMLInputElement): void {
    const typed = whole(box);
    this.patchMove(slot, {
      power: typed === null ? null : between(typed, 0, 999),
    });
  }

  protected setBase(stat: Stat, box: HTMLInputElement): void {
    const pokemon = this.pokemon();
    const typed = whole(box);
    if (!pokemon) return;
    const { [stat]: _, ...rest } = pokemon.baseStats;
    this.patch({
      baseStats:
        typed === null ? rest : { ...rest, [stat]: between(typed, 1, 255) },
    });
  }

  protected boostOf(stat: Stat): number {
    return stat === 'hp' ? 0 : (this.pokemon()?.boosts[stat] ?? 0);
  }

  protected setBoost(stat: Stat, stages: number): void {
    const pokemon = this.pokemon();
    if (pokemon)
      this.patch({
        boosts: { ...pokemon.boosts, [stat as BoostId]: stages },
      });
  }

  protected setLevel(box: HTMLInputElement): void {
    this.patch({ level: between(whole(box) ?? 100, 1, 100) });
  }

  protected setHp(box: HTMLInputElement): void {
    const typed = whole(box);
    this.patch({ hp: typed === null ? null : between(typed, 1, this.maxHp()) });
  }

  protected setHpPercent(box: HTMLInputElement): void {
    const typed = box.valueAsNumber;
    this.patch({
      hp: Number.isNaN(typed)
        ? null
        : between(Math.round((typed / 100) * this.maxHp()), 1, this.maxHp()),
    });
  }

  protected setType(place: 0 | 1, type: string): void {
    const pokemon = this.pokemon();
    if (!pokemon) return;
    const types = [...this.engine().typesOf(pokemon)];
    if (type) types[place] = type;
    else types.splice(place, 1);
    this.patch({ types: [...new Set(types)] });
  }

  protected settle(box: HTMLInputElement, value: number | string): void {
    box.value = `${value}`;
  }

  protected describe(set: PokemonSet): string {
    const item = set.item ? this.engine().nameOf('items', set.item) : '';
    return [item, set.nature].filter(Boolean).join(', ');
  }

  protected use(set: PokemonSet): void {
    this.store.use(this.side(), set);
    this.setsMenu()?.close();
  }

  protected import(): void {
    const error = this.store.importText(this.side(), this.text());
    this.textError.set(error);
    if (error) return;
    this.text.set('');
    this.setsMenu()?.close();
  }

  protected copy(): void {
    if (this.clipboard.copy(this.store.exportText(this.side())))
      this.toasts.success('Set copied.');
    else this.toasts.error('Could not copy the set.');
  }
}
