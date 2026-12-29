import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import type { SideIndex } from '../calc/calc.models';
import { fieldSummary } from '../calc/conditions';
import { CalcStore } from '../state/calc-store';
import { CalcFieldDialogComponent } from './calc-field-dialog.component';
import {
  CalcSideDialogComponent,
  type SideDialogData,
} from './calc-side-dialog.component';

@Component({
  selector: 'pdz-calc-conditions',
  imports: [CardComponent, IconComponent],
  template: `
    <pdz-card padding="none">
      <div class="conditions">
        @for (part of parts(); track part.name) {
          <button
            type="button"
            class="conditions__part"
            aria-haspopup="dialog"
            (click)="part.open()"
          >
            <span class="conditions__text">
              <span class="conditions__name">{{ part.name }}</span>
              <span class="conditions__on">{{
                part.on.length ? part.on.join(', ') : 'Nothing set'
              }}</span>
            </span>
            <pdz-icon size="sm" name="tune" aria-hidden="true" />
          </button>
        }
      </div>
    </pdz-card>
  `,
  styleUrl: './calc-conditions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalcConditionsComponent {
  private readonly store = inject(CalcStore);
  private readonly dialogs = inject(DialogService);

  protected readonly parts = computed(() => {
    const [mine, theirs] = this.store.summaries();
    return [
      { name: 'Your Side', on: mine, open: () => this.openSide(0) },
      {
        name: 'Field',
        on: fieldSummary(this.store.field()),
        open: () => this.openField(),
      },
      { name: 'Their Side', on: theirs, open: () => this.openSide(1) },
    ];
  });

  private openSide(side: SideIndex): void {
    this.dialogs.open<CalcSideDialogComponent, void, SideDialogData>(
      CalcSideDialogComponent,
      {
        heading: side === 0 ? 'Your Side' : 'Their Side',
        size: 'sm',
        data: { store: this.store, side },
      },
    );
  }

  private openField(): void {
    this.dialogs.open<CalcFieldDialogComponent, void, CalcStore>(
      CalcFieldDialogComponent,
      { heading: 'Field', size: 'sm', data: this.store },
    );
  }
}
