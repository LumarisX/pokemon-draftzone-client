import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { type PokemonSet, toID } from '@pdz/sets';
import { MegaToggleComponent } from './mega-toggle.component';
import { NaturePickerComponent } from './nature-picker.component';
import { MatchupStore } from '../state/matchup-store';
import { TeraPickerComponent } from './tera-picker.component';

@Component({
  selector: 'pdz-set-details',
  imports: [
    ButtonComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    MegaToggleComponent,
    NaturePickerComponent,
    TeraPickerComponent,
    MenuComponent,
    MenuTriggerDirective,
    PokemonTypeComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SlideToggleComponent,
    SpriteComponent,
  ],
  templateUrl: './set-details.component.html',
  styleUrl: './set-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetDetailsComponent {
  protected readonly builder = inject(MatchupStore);
  protected readonly store = this.builder.team;

  protected readonly pokemon = computed(() => {
    const set = this.store.activeSet();
    return set ? this.builder.pokemon(set.id) : undefined;
  });
  protected readonly abilities = computed(() =>
    (this.store.activeSpecies()?.abilities ?? []).map((name) => ({
      id: toID(name),
      name,
    })),
  );

  protected patch(change: Partial<PokemonSet>): void {
    this.store.updateActive((set) => ({ ...set, ...change }));
  }

  protected setAbility(ability: string): void {
    const set = this.store.activeSet();
    const mega = set && this.store.megaOf(set);
    if (mega?.ready && this.store.evolved()) return;
    this.patch({ ability });
  }

  protected setNumber(
    field: 'level' | 'happiness',
    box: HTMLInputElement,
    min: number,
    max: number,
  ): void {
    const typed = Math.trunc(box.valueAsNumber);
    const value = Number.isNaN(typed)
      ? (this.store.activeSet()?.[field] ?? max)
      : Math.min(Math.max(typed, min), max);
    box.value = `${value}`;
    this.patch({ [field]: value });
  }
}
