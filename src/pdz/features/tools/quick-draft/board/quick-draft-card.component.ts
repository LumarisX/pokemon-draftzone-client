import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { StatStripComponent } from '@pdz/shared/data/stat-table/stat-strip.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { QuickDraftPokemon } from '../quick-draft.model';

export const DEAL_MS = 240;
export const DEAL_STEP_MS = 60;
export const SPRITE_WAIT_MS = 2000;

@Component({
  selector: 'pdz-quick-draft-card',
  imports: [
    CardComponent,
    IconComponent,
    PokemonTypeComponent,
    SpriteComponent,
    StatStripComponent,
  ],
  templateUrl: './quick-draft-card.component.html',
  styleUrl: './quick-draft-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--deal-order]': 'order()',
    '[class.revealed]': 'revealed()',
    '[class.flipped]': 'flipped()',
  },
})
export class QuickDraftCardComponent {
  readonly pokemon = input.required<QuickDraftPokemon | null>();
  readonly order = input(0);
  readonly flipped = input(false, { transform: booleanAttribute });
  readonly selected = input(false, { transform: booleanAttribute });
  readonly chosen = output<QuickDraftPokemon>();

  protected readonly revealed = signal(false);
  protected readonly spriteReady = signal(false);
  private readonly dealt = signal(false);
  private readonly arrived = computed(() => !!this.pokemon());

  constructor() {
    effect((onCleanup) => {
      const still = window.matchMedia?.(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      const wait = still ? 0 : DEAL_MS + this.order() * DEAL_STEP_MS;
      const timer = setTimeout(() => this.dealt.set(true), wait);
      onCleanup(() => clearTimeout(timer));
    });
    effect((onCleanup) => {
      if (!this.arrived()) return;
      const timer = setTimeout(
        () => this.spriteReady.set(true),
        SPRITE_WAIT_MS,
      );
      onCleanup(() => clearTimeout(timer));
    });
    effect(() => {
      const ready = this.spriteReady() || this.flipped();
      if (this.arrived() && this.dealt() && ready) this.revealed.set(true);
    });
  }
}
