import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  COMPARE_MOVES,
  matchesMove,
  type MoveSort,
} from '@pdz/features/teambuilder/calc/move-list';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { type Member, PrepLabStore, rangeText } from './prep-lab.store';

@Component({
  selector: 'pdz-prep-moves',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    InputDirective,
    PokemonTypeComponent,
  ],
  templateUrl: './prep-moves.component.html',
  styleUrl: './prep-moves.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrepMovesComponent {
  private readonly store = inject(PrepLabStore);

  readonly member = input.required<Member>();
  readonly rival = input.required<Member | null>();
  readonly slot = input.required<number>();
  readonly chosen = output<string>();
  readonly closed = output<void>();

  protected readonly query = signal('');
  protected readonly sort = signal<MoveSort>('best');
  protected readonly columns: readonly { id: MoveSort; label: string }[] = [
    { id: 'type', label: 'Type' },
    { id: 'name', label: 'Move' },
    { id: 'power', label: 'Power' },
    { id: 'accuracy', label: 'Acc.' },
  ];

  protected readonly current = computed(
    () => this.store.setOf(this.member()).moves[this.slot()],
  );

  protected readonly rows = computed(() => {
    const member = this.member();
    const rival = this.rival();
    const { moves } = this.store.setOf(member);
    const terms = this.query().trim().split(/\s+/).filter(Boolean);
    return member.learnset
      .map((move) => this.store.asUsed(member, move))
      .filter((move) => terms.every((term) => matchesMove(move, term)))
      .map((move) => ({
        move,
        hit: rival && this.store.hit(member, rival, move),
        chosen: moves.includes(move.id),
      }))
      .sort(COMPARE_MOVES[this.sort()])
      .map(({ move, hit, chosen }) => ({
        move,
        chosen,
        here: move.id === this.current(),
        worth: rival ? rangeText(hit) || '—' : move.strength || '—',
      }));
  });
}
