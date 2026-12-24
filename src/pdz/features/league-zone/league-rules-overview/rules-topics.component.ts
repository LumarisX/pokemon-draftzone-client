import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { MarkdownModule } from 'ngx-markdown';
import { RuleItemComponent } from './rule-item.component';
import { RulesTopicView } from './rules-page.model';

@Component({
  selector: 'pdz-rules-topics',
  imports: [CardComponent, MarkdownModule, NgTemplateOutlet, RuleItemComponent],
  templateUrl: './rules-topics.component.html',
  styleUrl: './rules-topics.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RulesTopicsComponent {
  readonly topics = input.required<RulesTopicView[]>();
}
