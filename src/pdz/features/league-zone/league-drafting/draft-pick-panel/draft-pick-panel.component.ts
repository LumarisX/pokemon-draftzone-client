import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import {
  DRAFT_PICKER,
  DraftChoice,
} from '@pdz/features/league-zone/league-drafting/draft-picker';
import { PickCandidate } from '@pdz/features/tier-lists/tier-list/tier-list.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { NumberSuffixPipe } from '@pdz/shared/pipes/number-suffix.pipe';

@Component({
  selector: 'pdz-draft-pick-panel',
  imports: [
    ButtonComponent,
    CheckComponent,
    ChoiceDirective,
    EmptyStateComponent,
    IconComponent,
    NumberSuffixPipe,
    PokemonComponent,
    SpriteComponent,
  ],
  templateUrl: './draft-pick-panel.component.html',
  styleUrl: './draft-pick-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftPickPanelComponent {
  private readonly picker = inject(DRAFT_PICKER);
  private readonly ref = inject(DialogRef);

  readonly candidate = input.required<PickCandidate>();

  readonly mode = this.picker.pickMode;
  readonly isSubmitting = this.picker.isSubmitting;
  readonly hasPoints = computed(() => this.picker.pointsLeft() !== null);

  readonly asCaptain = linkedSignal({
    source: () => this.candidate().id,
    computation: () => false,
  });

  readonly taken = computed(
    () =>
      this.candidate().unavailable ||
      this.picker.takenIds().has(this.candidate().id),
  );

  readonly choice = computed<DraftChoice | null>(() => {
    const candidate = this.candidate();
    const captain = this.asCaptain() && candidate.teraCost != null;
    const cost = captain ? candidate.teraCost : candidate.cost;
    if (cost == null) return null;
    return {
      id: candidate.id,
      name: candidate.name,
      tier: candidate.tier,
      cost,
      types: candidate.types,
      addons: captain ? ['Tera Captain'] : undefined,
    };
  });

  readonly pointsAfter = computed(() => {
    const left = this.picker.pointsLeft();
    const cost = this.choice()?.cost;
    return left === null || cost == null ? null : left - cost;
  });

  readonly overBudget = computed(() => (this.pointsAfter() ?? 0) < 0);

  readonly rows = computed(() => {
    const id = this.candidate().id;
    return this.picker.queueOptions().map((option) => ({
      ...option,
      queuedAt: option.choices.findIndex((pokemon) => pokemon.id === id),
    }));
  });

  draft(): void {
    const choice = this.choice();
    if (!choice || this.overBudget()) return;
    this.picker.draft(choice);
    this.ref.close();
  }

  queue(slot: number): void {
    const choice = this.choice();
    if (!choice || this.overBudget()) return;
    this.picker.queue(choice, slot);
    this.ref.close();
  }

  unqueue(slot: number): void {
    this.picker.unqueue(this.candidate().id, slot);
    this.ref.close();
  }
}
