import { hasTopicSettings } from './rule-settings';
import { RuleSection, RulesSettings, RuleTopic } from './rules-lab.types';

export interface RulesBlock {
  id: string;
  title: string;
  topic: RuleTopic | null;
  body: string;
  half: boolean;
}

export const RULE_TOPICS: readonly { id: RuleTopic; label: string }[] = [
  { id: 'draft', label: 'Draft' },
  { id: 'trades', label: 'Trades' },
  { id: 'battles', label: 'Battles' },
  { id: 'bans', label: 'Bans' },
  { id: 'standings', label: 'Standings' },
  { id: 'prizes', label: 'Prizes' },
];

export function sortedByTopic<T extends RuleSection>(sections: T[]): T[] {
  const rank = (section: T) => {
    const index = RULE_TOPICS.findIndex(({ id }) => id === section.topic);
    return index < 0 ? RULE_TOPICS.length : index;
  };
  return [...sections].sort((a, b) => rank(a) - rank(b));
}

export function rulesBlocks(
  sections: RuleSection[],
  settings: RulesSettings | null,
): RulesBlock[] {
  const topics = RULE_TOPICS.flatMap(({ id, label }) => {
    const written = sections.find((section) => section.topic === id);
    const shown = !!settings && hasTopicSettings(id, settings);
    if (!written && !shown) return [];
    return [
      {
        id: `rules-${id}`,
        title: written?.title.trim() || label,
        topic: shown ? id : null,
        body: written?.body ?? '',
        half: false,
      },
    ];
  });
  const others = sections
    .filter((section) => !section.topic)
    .map((section, index) => ({
      id: `rule-${index}`,
      title: section.title,
      topic: null,
      body: section.body,
      half: false,
    }));
  return [...paired(topics), ...others];
}

function paired(blocks: RulesBlock[]): RulesBlock[] {
  const short = (block: RulesBlock | undefined) =>
    !!block && block.topic !== 'draft' && !block.body.trim();
  const result: RulesBlock[] = [];
  for (let index = 0; index < blocks.length; index++) {
    const pair = short(blocks[index]) && short(blocks[index + 1]);
    result.push({ ...blocks[index], half: pair });
    if (pair) result.push({ ...blocks[++index], half: true });
  }
  return result;
}
