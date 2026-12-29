import {
  ChangeDetectionStrategy,
  Component,
  computed,
  linkedSignal,
  signal,
} from '@angular/core';
import { createSet, getStatSystem, type PokemonSet } from '@pdz/sets';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { labOpponents } from './lab-opponents';
import { SetBuilderComponent } from './set-builder.component';

const POKEMON = [
  { id: 'garchomp', name: 'Garchomp' },
  { id: 'incineroar', name: 'Incineroar' },
  { id: 'rotomwash', name: 'Rotom-Wash' },
  { id: 'clefable', name: 'Clefable' },
  { id: 'kingambit', name: 'Kingambit' },
  { id: 'mew', name: 'Mew' },
  { id: 'ditto', name: 'Ditto' },
];

@Component({
  selector: 'pdz-set-lab',
  imports: [
    CardComponent,
    PageComponent,
    PageHeaderComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SetBuilderComponent,
  ],
  template: `
    <pdz-page type="tool">
      <pdz-page-header
        title="Set Lab"
        help="One set builder, at the sizes pages will use it."
      >
        <div pdz-page-header-actions>
          <pdz-select
            class="lab__select"
            size="sm"
            aria-label="Pokémon"
            [value]="id()"
            (valueChange)="id.set($any($event))"
          >
            @for (option of pokemon; track option.id) {
              <pdz-option [value]="option.id" [label]="option.name" />
            }
          </pdz-select>
          <pdz-segmented
            size="sm"
            aria-label="Stat points"
            [value]="ruleset()"
            (valueChange)="ruleset.set($any($event))"
          >
            <pdz-segmented-option value="Gen9 NatDex" label="EVs" />
            <pdz-segmented-option value="Champions NatDex" label="SPs" />
          </pdz-segmented>
        </div>
      </pdz-page-header>
      <div class="lab__switches">
        <pdz-segmented
          aria-label="Size"
          [value]="width()"
          (valueChange)="width.set($any($event))"
        >
          <pdz-segmented-option value="wide" label="Wide" />
          <pdz-segmented-option value="compact" label="Compact" />
          <pdz-segmented-option value="phone" label="Phone" />
        </pdz-segmented>
      </div>
      <pdz-card class="lab__card" [attr.data-width]="width()">
        <pdz-set-builder
          [ruleset]="ruleset()"
          [compact]="width() === 'compact'"
          [opponents]="opponents()"
          [(set)]="set"
        />
      </pdz-card>
    </pdz-page>
  `,
  styleUrl: './set-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetLabComponent {
  protected readonly pokemon = POKEMON;
  protected readonly id = signal('garchomp');
  protected readonly ruleset = signal('Gen9 NatDex');
  protected readonly width = signal<'wide' | 'compact' | 'phone'>('wide');
  protected readonly opponents = computed(() =>
    labOpponents(
      getStatSystem(
        this.ruleset().startsWith('Champions') ? 'statPoints' : 'evs',
      ),
    ),
  );
  protected readonly set = linkedSignal<PokemonSet>(() =>
    createSet({ id: this.id() }),
  );
}
