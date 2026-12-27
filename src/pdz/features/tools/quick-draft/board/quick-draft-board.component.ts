import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import {
  pickTiers,
  QuickDraftPokemon,
  QuickDraftSettings,
} from '../quick-draft.model';
import { quickDraftStorage } from '../quick-draft.storage';
import { QuickDraftCardComponent } from './quick-draft-card.component';

const OPTION_COUNT = 3;

type Deal = { round: number; options: QuickDraftPokemon[] };

@Component({
  selector: 'pdz-quick-draft-board',
  imports: [
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    PokemonComponent,
    QuickDraftCardComponent,
    SectionComponent,
  ],
  templateUrl: './quick-draft-board.component.html',
  styleUrl: './quick-draft-board.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickDraftBoardComponent {
  readonly settings = input.required<QuickDraftSettings>();
  readonly team = input.required<QuickDraftPokemon[]>();
  readonly options = input.required<QuickDraftPokemon[]>();
  readonly rerolls = input.required<number>();
  readonly busy = input(false, { transform: booleanAttribute });
  readonly error = input<string | null>(null);

  readonly picked = output<QuickDraftPokemon>();
  readonly rerolled = output<void>();
  readonly retried = output<void>();

  protected readonly selected = linkedSignal<
    QuickDraftPokemon[],
    QuickDraftPokemon | null
  >({
    source: this.options,
    computation: (options, previous) =>
      options.find(({ id }) => id === previous?.value?.id) ?? null,
  });

  private readonly deal = linkedSignal<QuickDraftPokemon[], Deal>({
    source: this.options,
    computation: (options, previous) => {
      if (!previous) return { round: 0, options };
      const { round, options: last } = previous.value;
      const same =
        !last.length ||
        (last.length === options.length &&
          last.every(({ id }, index) => id === options[index].id));
      return { round: same ? round : round + 1, options };
    },
  });

  protected readonly slots = computed(() => {
    const { round, options } = this.deal();
    return Array.from({ length: options.length || OPTION_COUNT }, (_, index) => ({
      key: `${round}-${index}`,
      pokemon: options[index] ?? null,
    }));
  });

  protected readonly flipped = signal(quickDraftStorage.showsStats());

  private readonly tiers = computed(() => pickTiers(this.settings().tiers));
  protected readonly total = computed(() => this.tiers().length);
  protected readonly upcoming = computed(() =>
    this.tiers()
      .slice(this.team().length)
      .map((tier, index) => ({ tier, pick: this.team().length + index + 1 })),
  );

  protected readonly filledFrom = computed(() => {
    const wanted = this.tiers()[this.team().length];
    const given = this.options()[0]?.tier;
    return given && given !== wanted ? { wanted, given } : null;
  });

  protected flip(): void {
    this.flipped.update((flipped) => !flipped);
    quickDraftStorage.saveShowsStats(this.flipped());
  }

  protected draft(): void {
    const pokemon = this.selected();
    if (pokemon && !this.busy()) this.picked.emit(pokemon);
  }
}
