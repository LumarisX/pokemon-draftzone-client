import {
  describeTiers,
  pickTiers,
  QuickDraftPokemon,
  sameTiers,
  toPaste,
} from './quick-draft.model';

const pokemon = (name: string, level: number) =>
  ({ id: name.toLowerCase(), name, level }) as QuickDraftPokemon;

describe('quick draft model', () => {
  const tiers = [
    { tier: 'OU', count: 2 },
    { tier: 'UU', count: 0 },
    { tier: 'RU', count: 1 },
  ];

  it('lists a tier per pick and leaves out empty ones', () => {
    expect(pickTiers(tiers)).toEqual(['OU', 'OU', 'RU']);
    expect(describeTiers(tiers)).toBe('2 OU, 1 RU');
  });

  it('matches tiers in any order, ignoring empty ones', () => {
    expect(
      sameTiers(tiers, [
        { tier: 'RU', count: 1 },
        { tier: 'OU', count: 2 },
      ]),
    ).toBe(true);
    expect(sameTiers(tiers, [{ tier: 'OU', count: 2 }])).toBe(false);
  });

  it('writes the level only when it is not 100', () => {
    expect(toPaste([pokemon('Garchomp', 100), pokemon('Ditto', 50)])).toBe(
      'Garchomp\n\nDitto\nLevel: 50\n',
    );
  });
});
