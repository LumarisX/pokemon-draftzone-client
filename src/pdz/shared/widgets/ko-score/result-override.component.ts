import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
} from '@angular/core';
import { KO_SIDES, KoSide } from './ko-graph.model';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';

export type ResultOverride = {
  winner: KoSide | null;
  score: Record<KoSide, number> | null;
};

export type ResultView = {
  score: Record<KoSide, number>;
  winner: KoSide | null;
};

let instances = 0;

export function resolveResult(
  auto: ResultView,
  override: ResultOverride | null,
): ResultView & { overridden: boolean } {
  if (!override) return { ...auto, overridden: false };
  const score = override.score ?? auto.score;
  const fromScore: KoSide | null =
    score.side1 === score.side2
      ? null
      : score.side1 > score.side2
        ? 'side1'
        : 'side2';
  return {
    score,
    winner: override.winner ?? (override.score ? fromScore : auto.winner),
    overridden: true,
  };
}

@Component({
  selector: 'pdz-result-override',
  templateUrl: './result-override.component.html',
  styleUrl: './result-override.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    CheckComponent,
    ChoiceDirective,
    FieldComponent,
    IconComponent,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
  ],
})
export class ResultOverrideComponent {
  readonly label = input.required<string>();
  readonly sideNames = input.required<Record<KoSide, string>>();
  readonly auto = input.required<ResultView>();
  readonly override = model<ResultOverride | null>(null);

  protected readonly sides = KO_SIDES;
  protected readonly name = `result-override-${++instances}`;

  protected readonly result = computed(() =>
    resolveResult(this.auto(), this.override()),
  );

  protected readonly winnerChoice = computed<KoSide | 'auto'>(
    () => this.override()?.winner ?? 'auto',
  );

  protected setWinner(choice: KoSide | 'auto'): void {
    const current = this.override();
    const winner = choice === 'auto' ? null : choice;
    this.commit({ winner, score: current?.score ?? null });
  }

  protected setScore(side: KoSide, raw: string): void {
    const value = Math.max(0, Math.floor(Number(raw)));
    if (!Number.isFinite(value)) return;
    const current = this.override();
    const score = { ...this.result().score, [side]: value };
    this.commit({ winner: current?.winner ?? null, score });
  }

  protected clear(): void {
    this.override.set(null);
  }

  private commit(next: ResultOverride): void {
    this.override.set(next.winner === null && next.score === null ? null : next);
  }
}
