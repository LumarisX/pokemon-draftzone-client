import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { PokemonRow, leaderBoards } from '../standings.model';

@Component({
  selector: 'pdz-pokemon-leaders',
  imports: [
    CardComponent,
    PokemonComponent,
    SectionComponent,
    TeamLogoComponent,
    TooltipDirective,
  ],
  templateUrl: './pokemon-leaders.component.html',
  styleUrl: './pokemon-leaders.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonLeadersComponent {
  readonly rows = input.required<readonly PokemonRow[]>();

  protected readonly boards = computed(() => leaderBoards(this.rows()));

  protected teamNames(row: PokemonRow): string {
    return row.teams.map((team) => team.name).join(', ');
  }
}
