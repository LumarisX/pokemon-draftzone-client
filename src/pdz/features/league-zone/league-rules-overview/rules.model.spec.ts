import { ruleItems } from './rules.model';
import { POOLED_RULES, RELAXED_RULES, TYPICAL_RULES } from './rules.samples';
import { RuleItem, RulesFacts } from './rules.types';

const find = (items: RuleItem[], id: string) =>
  items.find((item) => item.id === id);
const lines = (item: RuleItem | undefined) =>
  item?.view.kind === 'lines' ? item.view.lines : [];

describe('ruleItems', () => {
  it('lets organizers hide optional rules but never the core ones', () => {
    const items = ruleItems(TYPICAL_RULES, { prizes: false, roster: false });

    expect(find(items, 'prizes')?.shown).toBe(false);
    expect(find(items, 'roster')?.shown).toBe(true);
  });

  it('offers exactly the toggles the server saves', () => {
    const relaxed: RulesFacts = {
      ...TYPICAL_RULES,
      enforceBudget: false,
      enforceTierLimits: false,
      tiers: [{ name: 'S', required: 1, max: null }],
      pools: [
        { ...TYPICAL_RULES.pools[0], allowRemovals: true, hiddenPicks: true },
      ],
    };
    const toggles = ruleItems(relaxed, {})
      .filter(({ optional }) => optional)
      .map(({ id }) => id);

    expect(toggles.sort()).toEqual([
      'forfeit',
      'hiddenPicks',
      'outsideTiers',
      'overBudget',
      'pause',
      'platforms',
      'prizes',
      'skips',
      'takeBack',
      'tradeApproval',
      'tradeDeadline',
    ]);
  });

  it('leaves out rules whose setting is off', () => {
    const ids = ruleItems(RELAXED_RULES, {}).map(({ id }) => id);

    for (const id of ['prizes', 'skips', 'pause', 'tradeApproval', 'points'])
      expect(ids).not.toContain(id);
    expect(ids).toContain('trades');
  });

  it('keeps the forfeit score hidden until an organizer shows it', () => {
    const shown = (choice: { forfeit?: boolean }) =>
      find(ruleItems(TYPICAL_RULES, choice), 'forfeit')?.shown;

    expect(shown({})).toBe(false);
    expect(shown({ forfeit: true })).toBe(true);
  });

  it('names pools only on the rules where they differ', () => {
    const items = ruleItems(POOLED_RULES, {});
    const pools = (id: string) =>
      lines(find(items, id)).map((line) => line.pools);

    expect(pools('order')).toEqual(['Attack and Defense', 'Speed']);
    expect(pools('clock')).toEqual([null]);
    expect(pools('hiddenPicks')).toEqual(['Speed']);
  });

  it('shows no skip penalty with a time bank, where it does not apply', () => {
    const bank: RulesFacts = {
      ...TYPICAL_RULES,
      clock: { ...TYPICAL_RULES.clock, mode: 'bank' },
    };
    const help = (facts: RulesFacts) =>
      lines(find(ruleItems(facts, {}), 'skips'))[0].help;

    expect(help(TYPICAL_RULES)).toHaveLength(2);
    expect(help(bank)).toEqual([]);
  });
});
