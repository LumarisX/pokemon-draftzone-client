import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { TopPokemon } from '../tournament-landing.model';

@Component({
  selector: 'pdz-top-pokemon',
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    PokemonComponent,
    SectionComponent,
  ],
  template: `
    <pdz-section heading="Top Pokémon">
      <a
        pdz-section-trailing
        pdz-button
        variant="link"
        size="sm"
        [routerLink]="statsLink()"
        >All Pokémon</a
      >
      <pdz-card padding="sm">
        <ol class="rows">
          @for (row of rows(); track row.key) {
            <li class="row">
              <pdz-pokemon size="row" [pokemon]="row.pokemon">
                <span pdz-pokemon-meta class="row__team">
                  @if (row.link; as link) {
                    <a class="row__link" [routerLink]="link">{{
                      row.team
                    }}</a>
                  } @else {
                    {{ row.team }}
                  }
                </span>
              </pdz-pokemon>
              <span class="row__kills"
                >{{ row.kills }}
                <span class="row__unit">{{
                  row.kills === 1 ? "KO" : "KOs"
                }}</span></span
              >
            </li>
          }
        </ol>
      </pdz-card>
    </pdz-section>
  `,
  styleUrl: './top-pokemon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopPokemonComponent {
  readonly rows = input.required<readonly TopPokemon[]>();
  readonly statsLink = input.required<readonly unknown[]>();
}
