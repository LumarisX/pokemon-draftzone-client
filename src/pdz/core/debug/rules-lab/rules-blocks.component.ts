import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MarkdownModule } from 'ngx-markdown';
import { RuleTopicComponent } from './rule-topic.component';
import { RulesBlock } from './rule-topics';
import { RulesSettings } from './rules-lab.types';

@Component({
  selector: 'pdz-rules-blocks',
  imports: [CardComponent, MarkdownModule, RuleTopicComponent],
  templateUrl: './rules-blocks.component.html',
  styleUrl: './rules-blocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RulesBlocksComponent {
  readonly blocks = input.required<RulesBlock[]>();
  readonly settings = input<RulesSettings | null>(null);
}
