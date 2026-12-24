import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { League } from '@pdz/features/league-zone/league.interface';
import {
  OTHER_RULES,
  RULE_TOPICS,
} from '@pdz/features/league-zone/league-rules-overview/rules-page.model';
import {
  RuleItem,
  RulesContent,
} from '@pdz/features/league-zone/league-rules-overview/rules.types';

type TopicId = League.RuleTopic | 'other';

@Component({
  selector: 'pdz-rules-editor',
  imports: [
    ButtonComponent,
    CardComponent,
    FieldComponent,
    InputDirective,
    SelectComponent,
    SelectOptionComponent,
    SlideToggleComponent,
  ],
  templateUrl: './rules-editor.component.html',
  styleUrl: './rules-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RulesEditorComponent {
  readonly items = input.required<RuleItem[]>();
  readonly content = model.required<RulesContent>();

  protected readonly openIndex = signal<number | null>(null);

  protected readonly topicOptions: readonly { id: TopicId; title: string }[] = [
    ...RULE_TOPICS,
    { id: 'other', title: OTHER_RULES },
  ];

  protected readonly topics = computed(() => {
    const sections = this.content().sections.map((section, index) => ({
      ...section,
      index,
      excerpt: section.body
        .trim()
        .split('\n')[0]
        .replace(/^[-*#\s]+/, ''),
    }));
    return this.topicOptions.map(({ id, title }) => ({
      id,
      title,
      toggles: this.items().filter(
        (item) => item.optional && item.topic === id,
      ),
      sections: sections.filter(({ topic }) => (topic ?? 'other') === id),
    }));
  });

  protected toggleOpen(index: number): void {
    this.openIndex.update((open) => (open === index ? null : index));
  }

  protected show(id: string, shown: boolean): void {
    this.content.update((content) => ({
      ...content,
      shown: { ...content.shown, [id]: shown },
    }));
  }

  protected edit(index: number, patch: Partial<League.RuleSection>): void {
    this.setSections(
      this.content().sections.map((section, i) =>
        i === index ? { ...section, ...patch } : section,
      ),
    );
  }

  protected move(index: number, id: unknown): void {
    if (!this.topicOptions.some((topic) => topic.id === id)) return;
    this.edit(index, { topic: this.topicValue(id as TopicId) });
  }

  protected add(id: TopicId): void {
    const { sections } = this.content();
    this.setSections([
      ...sections,
      { title: '', body: '', topic: this.topicValue(id) },
    ]);
    this.openIndex.set(sections.length);
  }

  protected remove(index: number): void {
    this.setSections(this.content().sections.filter((_, i) => i !== index));
    this.openIndex.set(null);
  }

  protected swap(index: number, target: number): void {
    const sections = [...this.content().sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    this.setSections(sections);
    this.openIndex.set(target);
  }

  private topicValue(id: TopicId): League.RuleTopic | undefined {
    return id === 'other' ? undefined : id;
  }

  private setSections(sections: League.RuleSection[]): void {
    this.content.update((content) => ({ ...content, sections }));
  }
}
