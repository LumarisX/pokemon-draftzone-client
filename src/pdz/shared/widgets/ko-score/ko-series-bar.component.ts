import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { KO_SIDES, KoSide } from './ko-graph.model';
import {
  BestOf,
  KoMatchState,
  koForfeitWinner,
  koForfeited,
  koSeries,
  toggleKoForfeit,
} from './ko-match';
import {
  ResultOverride,
  ResultOverrideComponent,
} from './result-override.component';

@Component({
  selector: 'pdz-ko-series-bar',
  templateUrl: './ko-series-bar.component.html',
  styleUrl: './ko-series-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, ResultOverrideComponent],
})
export class KoSeriesBarComponent {
  readonly sideNames = input.required<Record<KoSide, string>>();
  readonly bestOf = input<BestOf>(null);
  readonly state = model.required<KoMatchState>();

  protected readonly sides = KO_SIDES;

  protected readonly series = computed(() =>
    koSeries(this.state(), this.bestOf()),
  );

  protected readonly showOverride = computed(
    () =>
      !this.state().forfeit &&
      this.bestOf() !== 1 &&
      this.series().games.length > 1,
  );

  protected readonly forfeitCaption = computed(() => {
    const forfeit = this.state().forfeit;
    if (!forfeit) return null;
    if (forfeit === 'both') return 'Double forfeit, a loss for both.';
    const winner = koForfeitWinner(forfeit);
    return winner ? `${this.sideNames()[winner]} wins by forfeit.` : null;
  });

  protected forfeited(side: KoSide): boolean {
    return koForfeited(this.state().forfeit, side);
  }

  protected toggleForfeit(side: KoSide): void {
    this.state.update((state) => ({
      ...state,
      forfeit: toggleKoForfeit(state.forfeit, side),
    }));
  }

  protected setOverride(override: ResultOverride | null): void {
    this.state.update((state) => ({ ...state, matchOverride: override }));
  }
}
