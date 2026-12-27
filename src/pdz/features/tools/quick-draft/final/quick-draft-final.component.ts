import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TOOLS_PATH } from '@pdz/core/route-paths';
import { RoleService } from '@pdz/core/services/role.service';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import {
  QuickDraftPokemon,
  QuickDraftSettings,
  toPaste,
} from '../quick-draft.model';

@Component({
  selector: 'pdz-quick-draft-final',
  imports: [
    ButtonComponent,
    CardComponent,
    PokemonComponent,
    RouterLink,
    SectionComponent,
  ],
  templateUrl: './quick-draft-final.component.html',
  styleUrl: './quick-draft-final.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickDraftFinalComponent {
  readonly team = input.required<QuickDraftPokemon[]>();
  readonly settings = input.required<QuickDraftSettings>();

  private readonly rulesets = inject(RulesetLabels);

  protected readonly me = toSignal(inject(RoleService).me$);
  protected readonly newDraftLink = draftLinks('').create;
  protected readonly matchupLink = ['/', TOOLS_PATH, 'quick-matchup'];

  private readonly ids = computed(() => this.team().map(({ id }) => id));
  protected readonly draftParams = computed(() => ({
    team: this.ids(),
    format: this.settings().format,
    ruleset: this.settings().ruleset,
  }));
  protected readonly matchupParams = computed(() => ({
    team1: this.ids(),
    format: this.settings().format,
    ruleset: this.settings().ruleset,
  }));
  protected readonly paste = computed(() => toPaste(this.team()));
  protected readonly notes = computed(
    () =>
      `${this.rulesets.label(this.settings().ruleset)}, ${this.settings().format}\nMade using Pokémon DraftZone`,
  );
}
