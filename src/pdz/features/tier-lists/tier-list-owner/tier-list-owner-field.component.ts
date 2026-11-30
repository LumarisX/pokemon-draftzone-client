import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { OwnerLeague, PERSONAL_OWNER } from './tier-list-owners.service';

@Component({
  selector: 'pdz-tier-list-owner-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FieldComponent, SelectComponent, SelectOptionComponent],
  template: `
    <div pdz-field label="Owner" hint="A league's organizers can all edit its lists.">
      <pdz-select aria-label="Owner" [(value)]="owner">
        <pdz-option [value]="personal" label="You" />
        @for (league of leagues(); track league.leagueSlug) {
          <pdz-option [value]="league.leagueSlug" [label]="league.name" />
        }
      </pdz-select>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class TierListOwnerFieldComponent {
  readonly leagues = input.required<OwnerLeague[]>();
  readonly owner = model<string>(PERSONAL_OWNER);

  protected readonly personal = PERSONAL_OWNER;
}
