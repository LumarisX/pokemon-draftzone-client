import { Clipboard } from '@angular/cdk/clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import type { SideIndex } from '../calc/calc.models';
import { CalcStore } from '../state/calc-store';

@Component({
  selector: 'pdz-calc-results',
  imports: [
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    PokemonTypeComponent,
    SpriteComponent,
  ],
  templateUrl: './calc-results.component.html',
  styleUrl: './calc-results.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalcResultsComponent {
  protected readonly store = inject(CalcStore);
  private readonly clipboard = inject(Clipboard);
  private readonly toasts = inject(ToastService);

  protected readonly sides = computed(() => {
    const engine = this.store.engine();
    const { pokemon } = this.store.state();
    const answers = this.store.answers();
    const speeds = this.store.speeds();
    const selected = this.store.selected();
    return ([0, 1] as const).map((side: SideIndex) => ({
      side,
      id: pokemon[side]?.id ?? '',
      name: engine?.nameOf('species', pokemon[side]?.id ?? '') ?? '',
      speed: speeds[side],
      rows: answers[side].flatMap((answer, slot) =>
        answer
          ? [
              {
                slot,
                answer,
                on: selected?.side === side && selected.slot === slot,
              },
            ]
          : [],
      ),
    }));
  });

  protected copy(text: string): void {
    if (!this.clipboard.copy(text))
      this.toasts.error('Could not copy the result.');
    else this.toasts.success('Result copied.');
  }
}
