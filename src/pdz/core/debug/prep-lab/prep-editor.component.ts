import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { abilityIn } from '@pdz/features/teambuilder/state/formes';
import { NaturePickerComponent } from '@pdz/shared/widgets/set-editor/nature-picker.component';
import { SetStatsComponent } from '@pdz/features/teambuilder/ui/set-stats.component';
import { TeraPickerComponent } from '@pdz/shared/widgets/set-editor/tera-picker.component';
import {
  type PokemonSet,
  type Stat,
  toID,
  withMove,
  withNature,
} from '@pdz/sets';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { MeterComponent } from '@pdz/shared/data/meter/meter.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import {
  type Member,
  type Pass,
  PrepLabStore,
  type Side,
  SYSTEM,
} from './prep-lab.store';
import { PrepMovesComponent } from './prep-moves.component';
import { PrepSetsComponent } from './prep-sets.component';
import { PrepTrendComponent } from './prep-trend.component';
import { PrepTypesComponent } from './prep-types.component';

@Component({
  selector: 'pdz-prep-editor',
  imports: [
    ButtonComponent,
    FieldComponent,
    IconComponent,
    MeterComponent,
    NaturePickerComponent,
    PokemonTypeComponent,
    PrepMovesComponent,
    PrepSetsComponent,
    PrepTrendComponent,
    PrepTypesComponent,
    SelectComponent,
    SelectOptionComponent,
    SetStatsComponent,
    SlideToggleComponent,
    SpriteComponent,
    TeraPickerComponent,
  ],
  templateUrl: './prep-editor.component.html',
  styleUrl: './prep-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrepEditorComponent {
  protected readonly store = inject(PrepLabStore);
  private readonly toasts = inject(ToastService);

  readonly side = input.required<Side>();
  readonly member = input.required<Member>();
  readonly done = output<void>();
  readonly picked = output<Member>();

  protected readonly rival = computed(
    () => this.store.picks()[this.side() === 0 ? 1 : 0],
  );
  protected readonly slot = signal<number | null>(null);
  protected readonly set = computed(() => this.store.setOf(this.member()));
  protected readonly pass = computed(() => {
    const rival = this.rival();
    return (
      rival &&
      this.store.aim(
        this.member(),
        this.store.speedIn(this.store.active(rival)),
      )
    );
  });
  protected readonly build = computed(() => this.store.active(this.member()));
  protected readonly several = computed(
    () => this.store.buildsOf(this.member()).length > 1,
  );
  protected readonly rivalName = computed(() => {
    const rival = this.rival();
    return rival && this.store.nameOf(rival);
  });
  protected readonly itemHint = computed(() => {
    const { mega, set } = this.build();
    if (mega?.ready) return undefined;
    if (mega) return `Needs ${this.store.itemName(mega.stone)} to Mega Evolve`;
    return this.member().items.find(({ id }) => id === set.item)?.desc;
  });
  protected readonly moveRows = computed(() =>
    this.store.moveRows(this.member(), this.rival()),
  );

  protected readonly abilities = computed(() =>
    this.build().forme.abilities.map((name) => ({ id: toID(name), name })),
  );
  protected readonly ability = computed(
    () =>
      abilityIn(this.build().forme.abilities, this.set().ability) ??
      this.abilities()[0]?.id ??
      '',
  );

  protected readonly rules = SYSTEM;
  protected readonly koChanges = (stat: Stat, totals: readonly number[]) => {
    const rival = this.rival();
    return rival
      ? this.store.koChangesFor(this.member(), rival, stat, totals)
      : [];
  };

  constructor() {
    effect(() => {
      this.member();
      this.slot.set(null);
    });
  }

  protected remove(): void {
    const { member, forme, index, set, label } = this.build();
    this.store.removeSet(member, index);
    this.toasts.info(`Removed ${forme.name}'s ${label}.`, {
      action: {
        label: 'Undo',
        run: () => this.store.insertSet(member, index, set),
      },
    });
  }

  protected patch(patch: Partial<PokemonSet>): void {
    this.change((set) => ({ ...set, ...patch }));
  }

  protected setAbility(ability: string): void {
    const { mega } = this.build();
    if (mega?.ready && this.store.isEvolved(this.member())) return;
    this.patch({ ability });
  }

  protected setNature(boost: Stat, drop: Stat): void {
    this.change((set) => withNature(set, boost, drop));
  }

  protected setMove(slot: number, move: string): void {
    this.change((set) => withMove(set, slot, move || null));
  }

  protected usePass(pass: Pass): void {
    this.change(() => pass.set);
  }

  protected change(change: (set: PokemonSet) => PokemonSet): void {
    this.store.update(this.member(), change);
  }
}
