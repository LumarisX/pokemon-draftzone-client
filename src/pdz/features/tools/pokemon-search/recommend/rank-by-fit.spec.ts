import {
  archetypeOf,
  attackSide,
  FitNote,
  FitPokemon,
  isAffordable,
  rankByFit,
} from './rank-by-fit';

type MonOptions = Partial<Omit<FitPokemon, 'scores' | 'stats'>> & {
  scores?: Partial<FitPokemon['scores']>;
  stats?: Partial<FitPokemon['stats']>;
};

function mon(id: string, options: MonOptions = {}): FitPokemon {
  return {
    id,
    name: id,
    weaks: [],
    resists: [],
    immunities: [],
    cost: null,
    ...options,
    scores: { power: 5, bulk: 5, speed: 5, overall: 5, ...options.scores },
    stats: { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80, ...options.stats },
  };
}

const order = (results: { pokemon: FitPokemon }[]) => results.map((r) => r.pokemon.id);
const notesFor = (results: { pokemon: FitPokemon; notes: FitNote[] }[], id: string) =>
  results.find((r) => r.pokemon.id === id)?.notes ?? [];

describe('rankByFit', () => {
  it('ranks by strength when the team is empty', () => {
    const results = rankByFit(
      [mon('weak', { scores: { overall: 2 } }), mon('strong', { scores: { overall: 9 } })],
      [],
    );

    expect(order(results)).toEqual(['strong', 'weak']);
  });

  it('leaves out Pokémon already on the team', () => {
    const garchomp = mon('garchomp');

    expect(order(rankByFit([garchomp, mon('other')], [garchomp]))).toEqual(['other']);
  });

  it('favors a Pokémon that covers a weakness the team shares', () => {
    const team = [mon('a', { weaks: ['Ground'] }), mon('b', { weaks: ['Ground'] })];
    const results = rankByFit(
      [mon('adds-weakness', { weaks: ['Ground'] }), mon('immune', { immunities: ['Ground'] })],
      team,
    );

    expect(order(results)[0]).toBe('immune');
    expect(notesFor(results, 'immune')).toContainEqual({ kind: 'covers', types: ['Ground'] });
  });

  it('favors the other attacking side when the team leans one way', () => {
    const special = { scores: { power: 8 }, stats: { atk: 60, spa: 130 } };
    const team = [mon('s1', special), mon('s2', special)];
    const results = rankByFit(
      [
        mon('special', special),
        mon('physical', { scores: { power: 8 }, stats: { atk: 130, spa: 60 } }),
      ],
      team,
    );

    expect(order(results)[0]).toBe('physical');
    expect(notesFor(results, 'physical')).toContainEqual({ kind: 'attacker', side: 'physical' });
  });

  it('favors bulk on the side the team is weaker on', () => {
    const team = [mon('a', { stats: { def: 50, spd: 130 } }), mon('b', { stats: { def: 50, spd: 130 } })];
    const results = rankByFit(
      [
        mon('special-wall', { scores: { bulk: 8 }, stats: { def: 50, spd: 150 } }),
        mon('physical-wall', { scores: { bulk: 8 }, stats: { def: 150, spd: 50 } }),
      ],
      team,
    );

    expect(order(results)[0]).toBe('physical-wall');
    expect(notesFor(results, 'physical-wall')).toContainEqual({ kind: 'wall', side: 'physical' });
  });

  it('raises the axis the team is short on', () => {
    const team = [mon('a', { scores: { speed: 1.5 } }), mon('b', { scores: { speed: 1.5 } })];
    const results = rankByFit(
      [mon('slow', { scores: { speed: 1.5 } }), mon('fast', { scores: { speed: 9.5 } })],
      team,
    );

    expect(order(results)[0]).toBe('fast');
    expect(notesFor(results, 'fast')[0]).toEqual({ kind: 'raises', axis: 'speed', average: 1.5 });
  });

  it('lets the preset change the order', () => {
    const team = [
      mon('a', { scores: { power: 3, bulk: 3, speed: 3 } }),
      mon('b', { scores: { power: 3, bulk: 3, speed: 3 } }),
    ];
    const candidates = [
      mon('hitter', { scores: { power: 9.5, bulk: 3, speed: 7, overall: 6 } }),
      mon('wall', { scores: { power: 3, bulk: 9.5, speed: 3, overall: 6 } }),
    ];

    expect(order(rankByFit(candidates, team, 'offense'))[0]).toBe('hitter');
    expect(order(rankByFit(candidates, team, 'bulk'))[0]).toBe('wall');
  });

  it('rewards value for cost against Pokémon at the same price', () => {
    const pool = [
      mon('p1', { cost: 10, scores: { overall: 4 } }),
      mon('p2', { cost: 10, scores: { overall: 4.5 } }),
      mon('p3', { cost: 10, scores: { overall: 4.2 } }),
    ];
    const bargain = mon('bargain', { cost: 10, scores: { overall: 8 } });
    const results = rankByFit([...pool, bargain], [], 'balanced', { pool: [...pool, bargain] });

    expect(order(results)[0]).toBe('bargain');
    expect(notesFor(results, 'bargain')).toContainEqual({ kind: 'value', cost: 10 });
  });

  it('penalizes spending well past a fair share of the budget', () => {
    const budget = { left: 40, requiredLeft: 4, cheapest: 1 };
    const results = rankByFit(
      [mon('pricey', { cost: 30, scores: { overall: 6 } }), mon('fair', { cost: 10, scores: { overall: 6 } })],
      [],
      'balanced',
      { budget },
    );

    expect(order(results)[0]).toBe('fair');
  });

  it('describes every pick against the real team, not the hypothetical one', () => {
    const team = [mon('a', { weaks: ['Ground'] }), mon('b', { weaks: ['Ground'] })];
    const results = rankByFit(
      [mon('one', { immunities: ['Ground'] }), mon('two', { immunities: ['Ground'] })],
      team,
    );

    expect(notesFor(results, 'one')).toContainEqual({ kind: 'covers', types: ['Ground'] });
    expect(notesFor(results, 'two')).toContainEqual({ kind: 'covers', types: ['Ground'] });
  });

  it('spreads the first picks across different needs', () => {
    const team = [
      mon('a', { weaks: ['Ground'], scores: { speed: 1 } }),
      mon('b', { weaks: ['Ground'], scores: { speed: 1 } }),
    ];
    const results = rankByFit(
      [
        mon('cover-1', { immunities: ['Ground'], scores: { speed: 1, overall: 5.6 } }),
        mon('cover-2', { immunities: ['Ground'], scores: { speed: 1, overall: 5.55 } }),
        mon('fast', { scores: { speed: 9.9, overall: 5.4 } }),
      ],
      team,
    );

    expect(order(results).slice(0, 2)).toEqual(['cover-1', 'fast']);
  });
});

describe('isAffordable', () => {
  const budget = { left: 20, requiredLeft: 3, cheapest: 5 };

  it('keeps enough for the cheapest Pokémon in each remaining required slot', () => {
    expect(isAffordable(mon('ok', { cost: 10 }), budget)).toBe(true);
    expect(isAffordable(mon('too-much', { cost: 11 }), budget)).toBe(false);
  });

  it('allows anything without a budget or a cost', () => {
    expect(isAffordable(mon('free'), budget)).toBe(true);
    expect(isAffordable(mon('any', { cost: 99 }), undefined)).toBe(true);
  });

  it('ranks unaffordable Pokémon after every affordable one', () => {
    const results = rankByFit(
      [mon('too-much', { cost: 11 }), mon('ok', { cost: 10 })],
      [],
      'balanced',
      { budget },
    );

    expect(order(results)).toEqual(['ok', 'too-much']);
  });
});

describe('attackSide', () => {
  it('reads the stats the scores used, so Huge Power counts as physical', () => {
    expect(attackSide(mon('azumarill', { stats: { atk: 100, spa: 60 } }))).toBe('physical');
    expect(attackSide(mon('even', { stats: { atk: 100, spa: 100 } }))).toBe('mixed');
  });
});

describe('archetypeOf', () => {
  it('places a Pokémon at its nearest archetype center', () => {
    expect(archetypeOf({ power: 2.5, bulk: 8, speed: 3, overall: 5 })).toBe('Walls');
    expect(archetypeOf({ power: 2.5, bulk: 1.5, speed: 8, overall: 4 })).toBe('Speedsters');
  });
});
