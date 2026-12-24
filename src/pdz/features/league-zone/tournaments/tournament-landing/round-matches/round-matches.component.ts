import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MatchupComponent } from '@pdz/shared/data/matchup/matchup.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { RoundView } from '../tournament-landing.model';

@Component({
  selector: 'pdz-round-matches',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    MatchupComponent,
    SectionComponent,
  ],
  templateUrl: './round-matches.component.html',
  styleUrl: './round-matches.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoundMatchesComponent {
  readonly rounds = input.required<readonly RoundView[]>();
  readonly start = input(0);
  readonly scheduleLink = input.required<readonly unknown[]>();

  protected readonly index = linkedSignal(() => this.start());
  protected readonly round = computed(() => this.rounds()[this.index()]);

  protected step(by: number): void {
    this.index.update((index) =>
      Math.min(Math.max(index + by, 0), this.rounds().length - 1),
    );
  }
}
