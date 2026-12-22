import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { ResultBoxComponent } from '@pdz/shared/data/result-box/result-box.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { PickOrderDiagramComponent } from '@pdz/features/league-zone/tournament-settings/pick-order-diagram.component';
import {
  draftView,
  forfeitText,
  prizeRows,
  tiebreakerLabels,
  tradeNotes,
} from './rule-settings';
import { RulesSettings, RuleTopic } from './rules-lab.types';

@Component({
  selector: 'pdz-rule-topic',
  imports: [
    IconComponent,
    NgTemplateOutlet,
    PickOrderDiagramComponent,
    ResultBoxComponent,
  ],
  templateUrl: './rule-topic.component.html',
  styleUrl: './rule-topic.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuleTopicComponent {
  readonly topic = input.required<RuleTopic>();
  readonly settings = input.required<RulesSettings>();

  protected readonly draft = computed(() => draftView(this.settings()));
  protected readonly trades = computed(() => tradeNotes(this.settings()));
  protected readonly forfeit = computed(() => forfeitText(this.settings()));
  protected readonly tiebreakers = computed(() =>
    tiebreakerLabels(this.settings()),
  );
  protected readonly prizes = computed(() => prizeRows(this.settings()));
  protected readonly points = computed(() => {
    const points = this.settings().standings?.points;
    if (!points) return [];
    return [
      { letter: 'W', result: 'win' as const, points: points.win },
      { letter: 'D', result: 'draw' as const, points: points.draw },
      { letter: 'L', result: 'loss' as const, points: points.loss },
    ];
  });

  protected picksLabel({
    required,
    optional,
  }: {
    required: number;
    optional: number;
  }): string {
    return [
      required ? `${required} required` : '',
      optional ? `${optional} optional` : '',
    ]
      .filter(Boolean)
      .join(', ');
  }

  protected balls(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index);
  }
}
