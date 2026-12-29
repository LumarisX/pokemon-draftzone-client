import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { StepperComponent } from '@pdz/shared/inputs/stepper/stepper.component';
import type { SideIndex } from '../calc/calc.models';
import {
  type PokemonFlag,
  SIDE_FLAGS,
  type SideFlag,
} from '../calc/conditions';
import type { CalcStore } from '../state/calc-store';

const MOST_FALLEN = 5;

export interface SideDialogData {
  readonly store: CalcStore;
  readonly side: SideIndex;
}

@Component({
  selector: 'pdz-calc-side-dialog',
  imports: [
    ButtonComponent,
    ChipComponent,
    SelectComponent,
    SelectOptionComponent,
    StepperComponent,
  ],
  template: `
    <section class="group">
      <h3 class="group__name">Hazards</h3>
      <div class="group__chips">
        <pdz-chip
          clickable
          [selected]="conditions().stealthRock"
          [tone]="conditions().stealthRock ? 'primary' : 'neutral'"
          (activated)="toggle('stealthRock')"
          >Stealth Rock</pdz-chip
        >
      </div>
      <div class="group__count">
        <span>Spikes</span>
        <pdz-stepper
          label="layers of Spikes"
          [max]="3"
          [value]="conditions().spikes"
          (valueChange)="store.patchSide(side, { spikes: $event })"
        />
      </div>
    </section>

    <section class="group">
      <h3 class="group__name">Support</h3>
      <div class="group__chips">
        @for (flag of flags(); track flag.id) {
          <pdz-chip
            clickable
            [selected]="conditions()[flag.id]"
            [tone]="conditions()[flag.id] ? 'primary' : 'neutral'"
            (activated)="toggle(flag.id)"
            >{{ flag.name }}</pdz-chip
          >
        }
      </div>
      @if (store.field().doubles) {
        <div class="group__count">
          <span>Ally's Ability</span>
          <pdz-select
            class="group__select"
            size="sm"
            aria-label="Ally's ability"
            [value]="conditions().allyAbility"
            (valueChange)="store.patchSide(side, { allyAbility: $any($event) })"
          >
            <pdz-option value="" label="No Effect" />
            @for (ability of allyAbilities(); track ability.id) {
              <pdz-option [value]="ability.id" [label]="ability.name" />
            }
          </pdz-select>
        </div>
      }
    </section>

    <section class="group">
      <h3 class="group__name">{{ name() }}</h3>
      <div class="group__chips">
        <pdz-chip
          clickable
          [selected]="conditions().substitute"
          [tone]="conditions().substitute ? 'primary' : 'neutral'"
          (activated)="toggle('substitute')"
          >Substitute</pdz-chip
        >
        @if (pokemon(); as mon) {
          @for (flag of situations().flags; track flag.id) {
            <pdz-chip
              clickable
              [selected]="mon[flag.id]"
              [tone]="mon[flag.id] ? 'primary' : 'neutral'"
              (activated)="togglePokemon(flag.id)"
              >{{ flag.name }}</pdz-chip
            >
          }
        }
      </div>
      @if (situations().fallen) {
        <div class="group__count">
          <span>Fainted Allies</span>
          <pdz-stepper
            label="fainted allies"
            [max]="mostFallen"
            [value]="pokemon()?.fallenAllies ?? 0"
            (valueChange)="store.patch(side, { fallenAllies: $event })"
          />
        </div>
      }
    </section>

    <div class="pdz-dialog-actions">
      <button
        pdz-button
        variant="ghost"
        color="neutral"
        (click)="store.clearSide(side)"
      >
        Clear
      </button>
      <button pdz-button (click)="ref.close()">Done</button>
    </div>
  `,
  styleUrl: './calc-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalcSideDialogComponent {
  private readonly data = inject(DIALOG_DATA) as SideDialogData;
  protected readonly ref = inject(DialogRef);
  protected readonly store = this.data.store;
  protected readonly side = this.data.side;
  protected readonly mostFallen = MOST_FALLEN;

  protected readonly conditions = computed(
    () => this.store.state().sides[this.side],
  );
  protected readonly pokemon = computed(
    () => this.store.state().pokemon[this.side],
  );
  protected readonly situations = computed(
    () => this.store.situations()[this.side],
  );
  protected readonly flags = computed(() =>
    SIDE_FLAGS.filter(({ doubles }) => !doubles || this.store.field().doubles),
  );
  protected readonly allyAbilities = computed(
    () => this.store.engine()?.allyAbilities ?? [],
  );
  protected readonly name = computed(() => {
    const id = this.pokemon()?.id;
    return (id && this.store.engine()?.nameOf('species', id)) || 'Pokémon';
  });

  protected toggle(id: SideFlag): void {
    this.store.patchSide(this.side, { [id]: !this.conditions()[id] });
  }

  protected togglePokemon(id: PokemonFlag): void {
    this.store.patch(this.side, { [id]: !this.pokemon()?.[id] });
  }
}
