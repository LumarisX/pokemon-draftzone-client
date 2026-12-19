import { makeWarningString } from './tier-list.utils';

describe('makeWarningString', () => {
  it('is empty when only list-wide bans apply', () => {
    expect(
      makeWarningString({ banned: { moves: ['Baton Pass'], abilities: ['Moody'] } }),
    ).toBe('');
  });

  it("names the Pokémon's own banned abilities and notes", () => {
    expect(
      makeWarningString({
        banned: { moves: ['Baton Pass'], abilities: ['Moody', 'Speed Boost'] },
        bannedAbilities: ['Speed Boost'],
        notes: 'Max one per team',
      }),
    ).toBe('Banned: Speed Boost Note: Max one per team');
  });
});
