import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { EMPTY_FIELD } from '../calc/calc.models';
import { ROOMS, TERRAINS, WEATHERS } from '../calc/conditions';
import type { CalcStore } from '../state/calc-store';

@Component({
  selector: 'pdz-calc-field-dialog',
  imports: [
    ButtonComponent,
    ChipComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
  ],
  template: `
    <section class="group">
      <h3 class="group__name">Format</h3>
      <pdz-segmented
        class="group__format"
        aria-label="Format"
        [value]="store.field().doubles"
        (valueChange)="store.patchField({ doubles: !!$event })"
      >
        <pdz-segmented-option [value]="false" label="Singles" />
        <pdz-segmented-option [value]="true" label="Doubles" />
      </pdz-segmented>
    </section>
    @for (group of groups; track group.name) {
      <section class="group">
        <h3 class="group__name">{{ group.name }}</h3>
        <div class="group__chips">
          @for (option of group.options; track option.id) {
            <pdz-chip
              clickable
              [selected]="isOn(option.id)"
              [tone]="isOn(option.id) ? 'primary' : 'neutral'"
              (activated)="group.toggle(option.id)"
              >{{ option.name }}</pdz-chip
            >
          }
        </div>
      </section>
    }
    <div class="pdz-dialog-actions">
      <button pdz-button variant="ghost" color="neutral" (click)="clear()">
        Clear
      </button>
      <button pdz-button (click)="ref.close()">Done</button>
    </div>
  `,
  styleUrl: './calc-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalcFieldDialogComponent {
  protected readonly store = inject(DIALOG_DATA) as CalcStore;
  protected readonly ref = inject(DialogRef);

  protected readonly groups = [
    {
      name: 'Weather',
      options: WEATHERS,
      toggle: (id: string) =>
        this.store.patchField({
          weather: this.store.field().weather === id ? '' : id,
        }),
    },
    {
      name: 'Terrain',
      options: TERRAINS,
      toggle: (id: string) =>
        this.store.patchField({
          terrain: this.store.field().terrain === id ? '' : id,
        }),
    },
    {
      name: 'Rooms and Gravity',
      options: ROOMS,
      toggle: (id: string) => {
        const { rooms } = this.store.field();
        this.store.patchField({
          rooms: rooms.includes(id)
            ? rooms.filter((room) => room !== id)
            : [...rooms, id],
        });
      },
    },
  ];

  protected isOn(id: string): boolean {
    const { weather, terrain, rooms } = this.store.field();
    return weather === id || terrain === id || rooms.includes(id);
  }

  protected clear(): void {
    const { doubles } = this.store.field();
    this.store.patchField({ ...EMPTY_FIELD, doubles });
  }
}
