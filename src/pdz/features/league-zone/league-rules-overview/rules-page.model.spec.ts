import { closingTime } from './rules.model';
import { roundSteps, rulesTopics, topicLinks } from './rules-page.model';
import { RELAXED_RULES, TYPICAL_RULES } from './rules.samples';
import { RulesContent, RulesFacts } from './rules.types';

const topicsOf = (facts: RulesFacts, content: Partial<RulesContent> = {}) =>
  rulesTopics({ facts, shown: {}, sections: [], ...content });

const factsOf = (
  id: string,
  facts: RulesFacts,
  content?: Partial<RulesContent>,
) =>
  topicsOf(facts, content).find((topic) => topic.id === `rules-${id}`)?.facts;

const titles = (facts: RulesFacts, content?: Partial<RulesContent>) =>
  topicsOf(facts, content).map(({ title }) => title);

describe('rulesTopics', () => {
  it('drops the trade details when trades are off', () => {
    const labels = (facts: RulesFacts) =>
      factsOf('trades', facts)!
        .rows!.flat()
        .map(({ label }) => label);

    expect(labels(TYPICAL_RULES)).toContain('Trade Limit');
    expect(labels(RELAXED_RULES)).toEqual(['Trades Allowed']);
  });

  it('follows the organizer toggles', () => {
    const shown = { tradeApproval: false, prizes: false, forfeit: true };

    expect(factsOf('trades', TYPICAL_RULES)?.notes).toHaveLength(1);
    expect(factsOf('trades', TYPICAL_RULES, { shown })?.notes).toEqual([]);
    expect(factsOf('matches', TYPICAL_RULES, { shown })?.notes).toHaveLength(1);
    expect(factsOf('prizes', TYPICAL_RULES, { shown })).toBeUndefined();
  });

  it('ranks by match points before the tiebreakers', () => {
    expect(factsOf('standings', TYPICAL_RULES)?.ranking).toEqual([
      'Match Points',
      'Pokémon Differential',
      'Game Differential',
      'Head-to-Head',
    ]);
  });

  it('puts rules written before topics existed under Other', () => {
    const sections = [{ title: 'Conduct', body: 'Be nice' }];

    expect(topicsOf(TYPICAL_RULES, { sections }).at(-1)).toMatchObject({
      title: 'Other',
      written: [{ title: 'Conduct' }],
    });
    expect(titles(TYPICAL_RULES)).not.toContain('Other');
  });

  it('drops a topic with nothing to say but keeps one with writing', () => {
    const section = { topic: 'standings' as const, title: '' };

    expect(titles(RELAXED_RULES)).not.toContain('Standings');
    expect(
      titles(RELAXED_RULES, { sections: [{ ...section, body: ' ' }] }),
    ).not.toContain('Standings');
    expect(
      titles(RELAXED_RULES, { sections: [{ ...section, body: 'By hand.' }] }),
    ).toContain('Standings');
  });
});

describe('roundSteps', () => {
  it('names the live round and its deadline only when there is one', () => {
    const [play] = roundSteps(TYPICAL_RULES);
    const closes = closingTime(TYPICAL_RULES.matchDeadline!.closes);

    expect(play.detail).toBe(`Round 4: by ${closes}`);
    expect(roundSteps(RELAXED_RULES)[0].detail).toBe('Before the round ends');
  });

  it('puts required replays inside the reporting step', () => {
    const steps = roundSteps(TYPICAL_RULES);

    expect(steps).toHaveLength(3);
    expect(steps[1].detail).toBe('Replays required');
  });
});

describe('topicLinks', () => {
  it('nests titled writing and gives untitled writing no link', () => {
    const topic = 'matches' as const;
    const links = topicLinks(
      topicsOf(TYPICAL_RULES, {
        sections: [
          { topic, title: 'Battles', body: 'Best of 3' },
          { topic, title: '', body: 'Bring 6' },
        ],
      }),
    );

    expect(links.filter(({ nested }) => nested)).toEqual([
      { id: 'rules-matches-0', label: 'Battles', nested: true },
    ]);
  });
});
