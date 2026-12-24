import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PickOrderDiagramComponent } from '@pdz/features/league-zone/tournament-settings/pick-order-diagram.component';
import { PauseBarComponent } from '@pdz/features/league-zone/tournament-settings/sections/pause-bar.component';
import { ResultBoxComponent } from '@pdz/shared/data/result-box/result-box.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { RuleItem } from './rules.types';

@Component({
  selector: 'pdz-rule-item',
  imports: [
    HelpComponent,
    IconComponent,
    NgTemplateOutlet,
    PauseBarComponent,
    PickOrderDiagramComponent,
    ResultBoxComponent,
  ],
  templateUrl: './rule-item.component.html',
  styleUrl: './rule-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RuleItemComponent {
  readonly item = input.required<RuleItem>();

  protected balls(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index);
  }

  protected picksLabel(
    label: string,
    { required, optional }: { required: number; optional: number },
  ): string {
    const parts = [
      required ? `${required} required` : '',
      optional ? `${optional} optional` : '',
    ].filter(Boolean);
    return `${label}: ${parts.join(', ')}`;
  }

  protected pointRows(points: { win: number; draw: number; loss: number }) {
    return [
      { letter: 'W', result: 'win' as const, points: points.win },
      { letter: 'D', result: 'draw' as const, points: points.draw },
      { letter: 'L', result: 'loss' as const, points: points.loss },
    ];
  }
}
