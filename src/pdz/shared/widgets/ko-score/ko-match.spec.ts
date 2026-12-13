import { koKey, linkKo, setKoState } from './ko-graph.model';
import { koMatchState, koSeries, toggleKoForfeit } from './ko-match';

const a = koKey('side1', 'pikachu');
const b = koKey('side2', 'gengar');

describe('ko-match', () => {
  it('toggles each side into and out of a forfeit', () => {
    expect(toggleKoForfeit(null, 'side1')).toBe('side1');
    expect(toggleKoForfeit('side1', 'side2')).toBe('both');
    expect(toggleKoForfeit('both', 'side1')).toBe('side2');
    expect(toggleKoForfeit('side2', 'side2')).toBeNull();
  });

  it('gives the match to the other side on a forfeit and to no one on a double', () => {
    const graph = linkKo(setKoState({ states: {}, edges: [] }, a, 'played'), a, b);
    const state = koMatchState({ side1: [a], side2: [b] }, [graph]);

    expect(koSeries(state, null).match.winner).toBe('side1');
    expect(koSeries({ ...state, forfeit: 'side1' }, null).match.winner).toBe(
      'side2',
    );
    expect(koSeries({ ...state, forfeit: 'both' }, null).match.winner).toBeNull();
  });
});
