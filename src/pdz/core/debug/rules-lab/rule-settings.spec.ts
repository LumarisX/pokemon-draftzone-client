import {
  draftView,
  hasTopicSettings,
  rosterView,
  tradeNotes,
} from './rule-settings';
import { RulesPool, RulesSettings } from './rules-lab.types';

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

describe('draftView', () => {
  it('shares one setup when every pool matches', () => {
    const view = draftView(
      settings({ pools: [pool(), pool({ name: 'Speed' })] }),
    );
    expect(view.pools).toEqual([]);
    expect(view.shared.clock).toBe('4 hours per pick');
    expect(view.clockNotes).toEqual(['Halved after each skip']);
  });

  it('gives each pool a row holding only what differs', () => {
    const view = draftView(
      settings({
        pools: [
          pool(),
          pool({ name: 'Speed', timerLength: 3600 }),
          pool({ name: 'Bonus', timed: false }),
        ],
      }),
    );
    expect(view.shared.order?.text).toBe('Snake order');
    expect(view.shared.clock).toBe('Pick timer');
    expect(
      view.pools.map(({ name, order, clock }) => [name, order, clock]),
    ).toEqual([
      ['Attack', null, '4 hours per pick'],
      ['Speed', null, '1 hour per pick'],
      ['Bonus', null, 'No pick timer'],
    ]);
  });

  it('shortens a turn that mixes hours and minutes', () => {
    const view = draftView(settings({ pools: [pool({ timerLength: 14100 })] }));
    expect(view.shared.clock).toBe('3h 55m per pick');
  });

  it('leaves timer notes out when no pool is timed', () => {
    const view = draftView(settings({ pools: [pool({ timed: false })] }));
    expect(view.shared.clock).toBeNull();
    expect(view.clockNotes).toEqual([]);
  });

  it('describes a time bank and pause hours', () => {
    const view = draftView(
      settings({
        draftClock: {
          ...settings().draftClock,
          mode: 'bank',
          bank: { start: 21600, perPick: 1800 },
          pauseHours: { mode: 'per-coach', start: '00:00', end: '08:30' },
        },
      }),
    );
    expect(view.shared.clock).toBe('6 hours for the whole draft');
    expect(view.clockNotes).toEqual([
      '+30 minutes for every pick',
      "Paused 12 AM to 8:30 AM in each coach's timezone",
    ]);
  });

  it('handles a tournament with no pools yet', () => {
    const view = draftView(settings({ pools: [] }));
    expect(view.shared).toEqual({ order: null, clock: null, duplicates: null });
    expect(view.pools).toEqual([]);
  });
});

describe('rosterView', () => {
  it('splits required and optional picks', () => {
    expect(rosterView(settings())).toMatchObject({
      required: 10,
      optional: 2,
      tiers: [],
    });
  });

  it('fills the picks the tiers leave open and lists the caps', () => {
    const view = rosterView(
      settings({
        draftCount: { min: 6, max: 8 },
        tiers: [
          { name: 'S', required: 0, max: 1 },
          { name: 'A', required: 2, max: 3 },
        ],
      }),
    );
    expect(view.tiers).toMatchObject([
      { label: 'S', required: 0, optional: 0, cap: '1 at most' },
      { label: 'A', required: 2, optional: 0, cap: '3 at most' },
      { label: 'Any Tier', required: 4, optional: 2, cap: null },
    ]);
  });

  it('draws the whole roster when quotas pass the minimum', () => {
    const view = rosterView(
      settings({
        draftCount: { min: 1, max: 4 },
        tiers: [{ name: 'A', required: 3, max: null }],
      }),
    );
    expect(view.tiers).toMatchObject([
      { label: 'A', required: 3, optional: 0 },
      { label: 'Any Tier', required: 0, optional: 1 },
    ]);
  });
});

describe('tradeNotes', () => {
  it('adds the next deadline when there is one', () => {
    expect(tradeNotes(settings())).toEqual(['Organizers approve every trade']);
    const notes = tradeNotes(
      settings({
        tradeDeadline: { round: 'Week 5', closes: '2026-03-06T20:00:00Z' },
      }),
    );
    expect(notes[1]).toMatch(/^Week 5 trades close .*Mar/);
  });
});

describe('hasTopicSettings', () => {
  it('leaves out topics with nothing set', () => {
    const topics = (
      ['draft', 'trades', 'battles', 'bans', 'standings', 'prizes'] as const
    ).filter((topic) => hasTopicSettings(topic, settings()));
    expect(topics).toEqual(['draft']);
  });
});
