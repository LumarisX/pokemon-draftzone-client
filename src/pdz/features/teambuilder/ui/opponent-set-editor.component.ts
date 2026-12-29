import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { SetEditorComponent } from '@pdz/shared/widgets/set-editor/set-editor.component';
import { abilityGroups, itemGroups, moveGroups } from '../data/set-options';
import { MatchupStore } from '../state/matchup-store';

@Component({
  selector: 'pdz-opponent-set-editor',
  imports: [SetEditorComponent],
  template: `
    @if (row(); as row) {
      @if (row.species; as species) {
        <pdz-set-editor
          teraOptional
          label="Their set"
          teraLabel="Terastallized"
          noMove="Any Move"
          [set]="row.set"
          [rules]="rules()"
          [base]="species.baseStats"
          [ability]="fighter()?.ability"
          [totals]="fighter()?.stats"
          [spread]="builder.foeSpread(row.set)"
          [items]="items()"
          [abilities]="abilities()"
          [moves]="moves()"
          (changed)="builder.updateFoe(index(), $event)"
        />
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OpponentSetEditorComponent {
  readonly index = input.required<number>();

  protected readonly builder = inject(MatchupStore);
  protected readonly rules = this.builder.team.statRules;

  protected readonly row = computed(() => this.builder.rows()[this.index()]);
  protected readonly fighter = computed(() => {
    const set = this.row()?.set;
    return set ? this.builder.foeFighter(set) : null;
  });
  protected readonly abilities = computed(() =>
    abilityGroups(this.row()?.species?.abilities),
  );
  protected readonly items = computed(() => {
    const items = this.builder.items();
    const id = this.row()?.set.item;
    if (!id || items.some((item) => item.id === id)) return itemGroups(items);
    const name = this.builder.team.names().item(id);
    return itemGroups([{ id, name, desc: '', pngId: '' }, ...items]);
  });
  protected readonly moves = computed(() =>
    moveGroups(
      this.builder.learnsets().get(this.row()?.species?.learnsetId ?? ''),
    ),
  );
}
