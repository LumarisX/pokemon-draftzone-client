import { rulesBlocks, sortedByTopic } from './rule-topics';
import { RuleSection, RulesPool, RulesSettings } from './rules-lab.types';

function pool(overrides: Partial<RulesPool> = {}): RulesPool {
  return {
    name: 'Attack',
    sequentialTurns: true,
    orderProgression: 'snake',
    timed: true,
    timerLength: 14400,
    allowDuplicates: false,
    ...overrides,
  };
}

function settings(overrides: Partial<RulesSettings> = {}): RulesSettings {
  return {
    format: 'Singles',
    ruleset: 'Paldea Dex',
    draftCount: { min: 10, max: 12 },
    pointTotal: 95,
    tiers: [],
    pools: [pool()],
    draftClock: {
      mode: 'turn',
      skipPenalty: 'half',
      penaltyWearsOff: false,
      pauseHours: { mode: 'off', start: '00:00', end: '08:00' },
      bank: { start: 3600, perPick: 0 },
    },
    tradePointLimit: null,
    tradeDeadline: null,
    forfeit: { gameDiff: 1, pokemonDiff: 2 },
    standings: null,
    prizeSplit: [],
    ...overrides,
  };
}

describe('rulesBlocks', () => {
  const written: RuleSection[] = [
    { title: 'Scheduling', body: 'Play weekly.' },
    { title: 'Battle Rules', body: 'Bring 6.', topic: 'battles' },
  ];

  it('puts settings topics first and keeps the organizer title', () => {
    expect(rulesBlocks(written, settings()).map((b) => b.title)).toEqual([
      'Draft',
      'Battle Rules',
      'Scheduling',
    ]);
  });

  it('pairs neighbouring topics that have no written rules', () => {
    const half = (sections: RuleSection[]) =>
      rulesBlocks(
        sections,
        settings({
          tradePointLimit: 7,
          prizeSplit: [{ place: 1, percent: 100 }],
        }),
      ).map((block) => [block.title, block.half]);

    expect(half([])).toEqual([
      ['Draft', false],
      ['Trades', true],
      ['Prizes', true],
    ]);
    expect(half([written[1]])).toEqual([
      ['Draft', false],
      ['Trades', false],
      ['Battle Rules', false],
      ['Prizes', false],
    ]);
  });

  it('still shows the written rules when the settings did not load', () => {
    expect(rulesBlocks(written, null).map((b) => b.body)).toEqual([
      'Bring 6.',
      'Play weekly.',
    ]);
  });

  it('sorts topic sections first without reordering the rest', () => {
    const sorted = sortedByTopic([
      { title: 'One', body: '' },
      { title: 'Bans', body: '', topic: 'bans' },
      { title: 'Two', body: '' },
      { title: 'Draft', body: '', topic: 'draft' },
    ]);
    expect(sorted.map((s) => s.title)).toEqual(['Draft', 'Bans', 'One', 'Two']);
  });
});
