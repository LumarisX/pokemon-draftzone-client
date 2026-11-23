import { Summary } from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { withPoolScores } from './pool-scores';

const rulesetScores = { power: 5, bulk: 5, speed: 5, overall: 5 };
const poolScores = { power: 9.012, bulk: 1.004, speed: 3.333, overall: 6.25 };

function summary(): Summary {
  return {
    teamName: 'Plan',
    stats: { mean: {}, median: {}, max: {} },
    team: [
      {
        id: 'garchomp',
        name: 'Garchomp',
        abilities: [],
        index: 0,
        types: ['Dragon', 'Ground'],
        bst: 600,
        baseStats: { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
        scores: rulesetScores,
        draftFormes: [{ id: 'garchompmega', name: 'Garchomp-Mega', scores: rulesetScores }],
      },
      {
        id: 'ditto',
        name: 'Ditto',
        abilities: [],
        index: 1,
        types: ['Normal'],
        bst: 288,
        baseStats: { hp: 48, atk: 48, def: 48, spa: 48, spd: 48, spe: 48 },
        scores: rulesetScores,
      },
    ],
  } as unknown as Summary;
}

describe('withPoolScores', () => {
  it('uses the pool scores for Pokémon and formes in the pool', () => {
    const pool = new Map([
      ['garchomp', { scores: poolScores }],
      ['garchompmega', { scores: poolScores }],
    ]);

    const result = withPoolScores(summary(), pool)!;

    expect(result.team[0].scores).toEqual(poolScores);
    expect(result.team[0].draftFormes?.[0].scores).toEqual(poolScores);
  });

  it('keeps the ruleset scores for Pokémon outside the pool', () => {
    const pool = new Map([['garchomp', { scores: poolScores }]]);

    const result = withPoolScores(summary(), pool)!;

    expect(result.team[1].scores).toEqual(rulesetScores);
  });

  it('returns the summary untouched without a pool', () => {
    const original = summary();

    expect(withPoolScores(original, undefined)).toBe(original);
    expect(withPoolScores(original, new Map())).toBe(original);
  });
});
