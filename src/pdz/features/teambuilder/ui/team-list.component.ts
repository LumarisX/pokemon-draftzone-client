import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { MatchupStore } from '../state/matchup-store';

@Component({
  selector: 'pdz-team-list',
  imports: [SpriteComponent],
  template: `
    @for (row of rows(); track row.pokemon.id) {
      <li class="roster__row" [class.roster__row--on]="row.active">
        <button
          type="button"
          class="roster__open"
          [attr.aria-label]="row.name + ', ' + row.detail"
          [attr.aria-current]="row.active ? 'true' : null"
          (click)="builder.edit(row.pokemon.id)"
        >
          <pdz-sprite
            size="sm"
            [pokemon]="row.pokemon"
            [state]="row.started ? null : 'benched'"
          />
          <span class="roster__text">
            <span class="roster__name">{{ row.name }}</span>
            <span
              class="roster__detail"
              [class.roster__detail--error]="row.problem"
              >{{ row.detail }}</span
            >
          </span>
        </button>
      </li>
    }
  `,
  styleUrl: './team-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'list',
    'aria-label': 'Your team',
    '[class.team-list--column]': 'column()',
  },
})
export class TeamListComponent {
  readonly column = input(false, { transform: booleanAttribute });

  protected readonly builder = inject(MatchupStore);

  protected readonly rows = computed(() => {
    const sets = this.builder.team.sets();
    const names = this.builder.team.names();
    const issues = this.builder.team.issues();
    const { used } = this.builder.team;
    const roster = this.builder.roster();
    const strays = this.builder.team
      .usedSets()
      .filter((set) => !this.builder.pokemon(set.id))
      .map(({ id, shiny }) => ({ id, name: names.species(id), shiny }));
    return [...roster, ...strays].map((pokemon) => {
      const index = used().find((at) => sets[at]?.id === pokemon.id) ?? -1;
      const count = sets.filter((set) => set.id === pokemon.id).length;
      const set = sets[index];
      const moves = set?.moves.filter((move) => move !== null).length ?? 0;
      const stray = !this.builder.pokemon(pokemon.id);
      const illegal = issues[index]?.some(
        (issue) => issue.severity === 'error',
      );
      return {
        pokemon,
        name: set?.nickname || pokemon.name,
        active: index >= 0 && index === this.builder.team.activeIndex(),
        started: set !== undefined,
        problem: stray || illegal,
        detail: !set
          ? 'No set yet'
          : stray
            ? 'Not on your roster'
            : illegal
              ? 'Not legal'
              : count > 1
                ? `${count} sets`
                : moves < 4
                  ? `${moves} of 4 moves`
                  : set.item
                    ? names.item(set.item)
                    : 'No item',
      };
    });
  });
}
