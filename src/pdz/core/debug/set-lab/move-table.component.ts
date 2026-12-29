import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import {
  COMPARE_MOVES,
  matchesMove,
  type MoveSort,
} from '@pdz/features/teambuilder/calc/move-list';
import type { LearnsetMove } from '@pdz/features/teambuilder/data/teambuilder.models';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';

@Component({
  selector: 'pdz-move-table',
  imports: [
    FieldComponent,
    IconComponent,
    InputDirective,
    PokemonTypeComponent,
  ],
  template: `
    <label pdz-field>
      <input
        pdz-input
        size="sm"
        type="search"
        autocomplete="off"
        spellcheck="false"
        placeholder="Name, type or tag, like fire !contact"
        aria-label="Filter moves"
        [value]="query()"
        (input)="query.set($any($event.target).value)"
        (keydown.enter)="pickFirst()"
      />
    </label>
    <div class="moves">
      <div class="moves__row moves__row--head">
        @for (column of columns; track column.id) {
          <button
            type="button"
            class="moves__sort"
            [class.moves__sort--on]="sort() === column.id"
            [class.moves__num]="column.number"
            [class.moves__wide]="column.wide"
            [attr.aria-pressed]="sort() === column.id"
            (click)="sort.set(column.id)"
          >
            {{ column.label }}
          </button>
        }
        <span class="moves__wide">Effect</span>
      </div>
      @for (move of rows(); track move.id) {
        <button
          type="button"
          class="moves__row moves__row--move"
          [class.moves__row--on]="chosen().includes(move.id)"
          [class.moves__row--other]="
            chosen().includes(move.id) && chosen()[slot() ?? -1] !== move.id
          "
          [attr.aria-pressed]="chosen().includes(move.id)"
          (click)="picked.emit(move.id)"
        >
          <span class="moves__type">
            <pdz-pokemon-type size="sm" content="icon" [type]="move.type" />
            <pdz-icon
              size="sm"
              [name]="move.category.toLowerCase()"
              [attr.aria-label]="move.category"
            />
          </span>
          <span class="moves__name"
            >{{ move.name }}
            @if (chosen().includes(move.id)) {
              <span class="moves__slot"
                >Move {{ chosen().indexOf(move.id) + 1 }}</span
              >
            }
          </span>
          <span class="moves__num">{{ move.basePower || '–' }}</span>
          <span class="moves__num">{{
            move.accuracy === true ? '–' : move.accuracy
          }}</span>
          <span class="moves__num moves__wide">{{ move.strength || '–' }}</span>
          <span class="moves__about">{{ move.desc }}</span>
        </button>
      } @empty {
        <p class="moves__none">No moves match</p>
      }
    </div>
  `,
  styleUrl: './move-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoveTableComponent {
  readonly moves = input.required<readonly LearnsetMove[]>();
  readonly chosen = input<readonly (string | null)[]>([]);
  readonly slot = input<number | null>(null);
  readonly picked = output<string>();

  protected readonly columns: readonly {
    readonly id: MoveSort;
    readonly label: string;
    readonly number?: boolean;
    readonly wide?: boolean;
  }[] = [
    { id: 'type', label: 'Type' },
    { id: 'name', label: 'Move' },
    { id: 'power', label: 'Power', number: true },
    { id: 'accuracy', label: 'Acc', number: true },
    { id: 'best', label: 'Strength', number: true, wide: true },
  ];
  protected readonly query = signal('');
  protected readonly sort = signal<MoveSort>('best');
  protected readonly rows = computed(() => {
    const terms = this.query().trim().split(/\s+/).filter(Boolean);
    return this.moves()
      .filter((move) => terms.every((term) => matchesMove(move, term)))
      .map((move) => ({ move, hit: null, chosen: false }))
      .sort(COMPARE_MOVES[this.sort()])
      .map(({ move }) => move);
  });

  protected pickFirst(): void {
    const first = this.rows()[0];
    if (!this.query().trim() || !first) return;
    this.picked.emit(first.id);
    this.query.set('');
  }
}
