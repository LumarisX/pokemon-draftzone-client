import {
  PokemonSearchOption,
  flatRows,
  tierAt,
  tierRows,
  tierStart,
} from './pokemon-search-rows';

const mon = (
  id: string,
  tier?: string,
  cost?: number,
): PokemonSearchOption => ({
  id,
  name: id,
  tier,
  cost,
});

describe('pokemon search rows', () => {
  it('puts a heading row before every tier but the first', () => {
    const rows = tierRows([
      mon('a', 'S', 20),
      mon('b', 'S', 20),
      mon('c', 'A', 9),
    ]);
    expect(rows.map((row) => row.id)).toEqual(['a', 'b', 'tier:A', 'c']);
    expect(rows[0].tier).toEqual({ name: 'S', cost: 20 });
    expect(rows[0].cost).toBeUndefined();
  });

  it('leaves the cost out when the tier name already says it', () => {
    expect(tierRows([mon('a', '20 Points', 20)])[0].tier?.cost).toBeUndefined();
    expect(tierRows([mon('a', '20 Points', 18)])[0].tier?.cost).toBe(18);
    expect(tierRows([mon('a', 'Tier 2', 2)])[0].tier?.cost).toBe(2);
    expect(flatRows([mon('a', '20 Points', 20)])[0].cost).toBeUndefined();
    expect(flatRows([mon('a', 'S', 20)])[0].cost).toBe(20);
  });

  it('shows costs on the rows when a tier holds more than one', () => {
    const rows = tierRows([mon('a', 'S', 20), mon('b', 'S', 18)]);
    expect(rows[0].tier?.cost).toBeUndefined();
    expect(rows.map((row) => row.cost)).toEqual([20, 18]);
  });

  it('gathers a tier whose options are apart and names the rest Other', () => {
    const rows = tierRows([mon('a', 'S'), mon('b'), mon('c', 'S')]);
    expect(rows.map((row) => row.id)).toEqual(['a', 'c', 'tier:Other', 'b']);
  });

  it('has no headings when no option has a tier', () => {
    expect(tierRows([mon('a'), mon('b')]).every((row) => !row.tier)).toBe(true);
  });

  it('keeps the tier above current until its heading row has passed', () => {
    const rows = tierRows([mon('a', 'S'), mon('b', 'A'), mon('c', 'A')]);
    expect(tierAt(rows, 1)?.name).toBe('S');
    expect(tierAt(rows, 2)?.name).toBe('A');
    expect(tierStart(rows, 3)).toBe(2);
  });
});
