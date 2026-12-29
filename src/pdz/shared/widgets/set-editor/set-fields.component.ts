import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { type Nature, type PokemonSet, withNature } from '@pdz/sets';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { NaturePickerComponent } from './nature-picker.component';
import { type PickerGroup, SetPickerComponent } from './set-picker.component';
import { TeraPickerComponent } from './tera-picker.component';

export type SetChange = (set: PokemonSet) => PokemonSet;

@Component({
  selector: 'pdz-set-fields',
  imports: [
    FieldComponent,
    NaturePickerComponent,
    SetPickerComponent,
    TeraPickerComponent,
  ],
  template: `
    <div class="fields">
      <div pdz-field label="Item">
        <pdz-set-picker
          clearable
          label="Item"
          placeholder="No Item"
          [size]="size()"
          [groups]="items()"
          [value]="set().item ?? null"
          (picked)="patch({ item: $event ?? undefined })"
        />
      </div>
      <div pdz-field label="Ability">
        <pdz-set-picker
          label="Ability"
          [size]="size()"
          [groups]="abilities()"
          [value]="ability() ?? set().ability ?? null"
          (picked)="patch({ ability: $event ?? undefined })"
        />
      </div>
      <div pdz-field label="Nature">
        <pdz-nature-picker
          [size]="size()"
          [value]="set().nature"
          (picked)="setNature($event)"
        />
      </div>
      @if (tera()) {
        <div pdz-field [label]="teraLabel()">
          <div class="fields__tera">
            <pdz-tera-picker
              [size]="size()"
              [label]="teraLabel()"
              [allowNone]="teraOptional()"
              [forced]="forcedTera()"
              [value]="set().teraType"
              (picked)="patch({ teraType: $event || undefined })"
            />
            <ng-content select="[pdz-set-tera]" />
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './set-fields.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetFieldsComponent {
  readonly set = input.required<PokemonSet>();
  readonly items = input.required<readonly PickerGroup[]>();
  readonly abilities = input.required<readonly PickerGroup[]>();
  readonly ability = input<string | undefined>();
  readonly tera = input(true, { transform: booleanAttribute });
  readonly teraLabel = input('Tera Type');
  readonly teraOptional = input(false, { transform: booleanAttribute });
  readonly forcedTera = input<string | undefined>();
  readonly size = input<'sm' | 'md'>('md');
  readonly changed = output<SetChange>();

  protected patch(change: Partial<PokemonSet>): void {
    this.changed.emit((set) => ({ ...set, ...change }));
  }

  protected setNature(nature: Nature): void {
    this.changed.emit((set) => withNature(set, nature.boost, nature.drop));
  }
}
