import { pickOrderDiagram } from './pick-order';
import { OrderProgression } from './settings-schema';

describe('pickOrderDiagram', () => {
  it('draws every order as eight rounds of four teams', () => {
    for (const progression of ['snake', 'linear', 'thuemorse'] as const) {
      const picks = pickOrderDiagram(progression).teams.flatMap(
        (team) => team.picks,
      );
      expect(picks).toHaveLength(32);
      expect(new Set(picks.map(({ x, y }) => `${x} ${y}`)).size).toBe(32);
    }
  });

  it("highlights one team's turn through the rounds", () => {
    const turns = (progression: OrderProgression) => {
      const { teams } = pickOrderDiagram(progression);
      const rows = [
        ...new Set(teams.flatMap(({ picks }) => picks.map(({ y }) => y))),
      ].sort((a, b) => a - b);
      return teams
        .filter((team) => team.shown)
        .flatMap(({ picks }) => picks.map(({ y }) => rows.indexOf(y) + 1));
    };
    expect(turns('snake')).toEqual([1, 4, 1, 4, 1, 4, 1, 4]);
    expect(turns('linear')).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(turns('thuemorse')).toEqual([1, 4, 4, 1, 4, 1, 1, 4]);
  });
});
