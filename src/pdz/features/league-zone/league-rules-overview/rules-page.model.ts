import { League } from '@pdz/features/league-zone/league.interface';
import { PageSection } from '@pdz/shared/layout/page-sections/page-sections.component';
import { closingTime, lineText, ruleItems } from './rules.model';
import { RuleItem, RulesFacts, RulesPage } from './rules.types';

export const RULE_TOPICS: readonly { id: League.RuleTopic; title: string }[] = [
  { id: 'format', title: 'Format' },
  { id: 'draft', title: 'Draft' },
  { id: 'matches', title: 'Matches' },
  { id: 'trades', title: 'Trades' },
  { id: 'standings', title: 'Standings' },
  { id: 'prizes', title: 'Prizes' },
];

export const OTHER_RULES = 'Other';

export type WrittenRule = { id: string; title: string; body: string };

export type RoundStep = { title: string; detail: string };

export type TopicFacts = {
  steps?: RoundStep[];
  rows?: RuleItem[][];
  ranking?: string[];
  prizes?: RuleItem;
  notes?: string[];
};

export type RulesTopicView = {
  id: string;
  title: string;
  facts: TopicFacts | null;
  written: WrittenRule[];
};

export function isWritten({ title, body }: League.RuleSection): boolean {
  return !!(title.trim() || body.trim());
}

export function rulesTopics({
  facts,
  shown,
  sections,
}: RulesPage): RulesTopicView[] {
  const written = (topic: League.RuleTopic | undefined): WrittenRule[] =>
    sections
      .filter((section) => section.topic === topic && isWritten(section))
      .map(({ title, body }, index) => ({
        id: `rules-${topic ?? 'other'}-${index}`,
        title: title.trim(),
        body,
      }));
  const known = topicFacts(facts, ruleItems(facts, shown));

  return [
    ...RULE_TOPICS.map(({ id, title }) => ({
      id: `rules-${id}`,
      title,
      facts: hasFacts(known[id]) ? known[id] : null,
      written: written(id),
    })),
    {
      id: 'rules-other',
      title: OTHER_RULES,
      facts: null,
      written: written(undefined),
    },
  ].filter((topic) => topic.facts || topic.written.length);
}

export function topicLinks(topics: readonly RulesTopicView[]): PageSection[] {
  return topics.flatMap(({ id, title, written }) => [
    { id, label: title },
    ...written
      .filter((section) => section.title)
      .map((section) => ({
        id: section.id,
        label: section.title,
        nested: true,
      })),
  ]);
}

export function roundSteps(facts: RulesFacts): RoundStep[] {
  const { matchDeadline, coachReporting, opponentApproval, requireReplays } =
    facts;
  const play = {
    title: 'Play your match',
    detail: matchDeadline
      ? `${matchDeadline.round}: by ${closingTime(matchDeadline.closes)}`
      : 'Before the round ends',
  };
  if (!coachReporting)
    return [play, { title: 'Organizers enter the result', detail: '' }];
  return [
    play,
    {
      title: 'Report the result',
      detail: requireReplays ? 'Replays required' : 'Either coach can',
    },
    {
      title: opponentApproval ? 'Your opponent approves' : 'Organizers approve',
      detail: opponentApproval ? 'Organizers settle disputes' : '',
    },
  ];
}

function topicFacts(
  facts: RulesFacts,
  items: readonly RuleItem[],
): Record<League.RuleTopic, TopicFacts> {
  const visible = new Map(
    items.filter(({ shown }) => shown).map((item) => [item.id, item]),
  );
  const pick = (...ids: string[]) => ids.flatMap((id) => visible.get(id) ?? []);
  const text = (...ids: string[]) => pick(...ids).flatMap(sentences);
  const points = pick('points');
  const ties = visible.get('ties')?.view;

  return {
    format: { rows: [pick('format', 'ruleset', 'tierList', 'platforms')] },
    draft: {
      rows: [
        pick('roster', 'budget', 'tiers'),
        pick('order', 'clock', 'skips', 'pause'),
      ],
      notes: text(
        'duplicates',
        'overBudget',
        'outsideTiers',
        'hiddenPicks',
        'takeBack',
      ),
    },
    matches: { steps: roundSteps(facts), notes: text('forfeit') },
    trades: {
      rows: [pick('trades', 'tradeLimit', 'tradeDeadline')],
      notes: text('tradeApproval'),
    },
    standings: {
      rows: [points],
      ranking: points.length
        ? ['Match Points', ...(ties?.kind === 'ties' ? ties.labels : [])]
        : [],
    },
    prizes: { prizes: visible.get('prizes') },
  };
}

function hasFacts(facts: TopicFacts): boolean {
  return Object.values(facts).some((value) =>
    Array.isArray(value) ? value.flat().length > 0 : !!value,
  );
}

function sentences({ view }: RuleItem): string[] {
  if (view.kind !== 'lines') return [];
  return view.lines.map((line) =>
    line.pools ? `${line.pools}: ${lineText(line)}` : lineText(line),
  );
}
