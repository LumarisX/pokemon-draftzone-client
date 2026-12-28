import type { LearnsetMove } from '@pdz/features/teambuilder/data/teambuilder.models';
import { type Hit, trendOf } from './damage';
import { COMPARE_MOVES, matchesMove, type MoveRow } from './move-list';

const move = (change: Partial<LearnsetMove> = {}): LearnsetMove => ({
  id: 'flamethrower',
  name: 'Flamethrower',
  type: 'Fire',
  category: 'Special',
  basePower: 90,
  accuracy: 100,
  pp: 15,
  desc: '',
  tags: [],
  isStab: false,
  strength: 90,
  ...change,
});
const hit = (average: number) => ({ average }) as Hit;

describe('matchesMove', () => {
  const punch = move({ name: 'Fire Punch', tags: ['Contact', 'Punch'] });

  it('matches name, type, category and tags', () => {
    expect(matchesMove(punch, 'firepunch')).toBe(true);
    expect(matchesMove(punch, 'special')).toBe(true);
    expect(matchesMove(punch, 'contact')).toBe(true);
    expect(matchesMove(punch, 'water')).toBe(false);
  });

  it('inverts with ! and ignores an empty term', () => {
    expect(matchesMove(punch, '!contact')).toBe(false);
    expect(matchesMove(move(), '!contact')).toBe(true);
    expect(matchesMove(move(), '!')).toBe(true);
  });
});

describe('COMPARE_MOVES', () => {
  const row = (change: Partial<LearnsetMove>, at: Hit | null): MoveRow => ({
    move: move(change),
    hit: at,
    chosen: false,
  });

  it('puts the most damage first, then the strongest', () => {
    const rows = [
      row({ id: 'a', strength: 50 }, null),
      row({ id: 'b', strength: 80 }, null),
      row({ id: 'c' }, hit(20)),
      row({ id: 'd' }, hit(40)),
    ].sort(COMPARE_MOVES.best);
    expect(rows.map(({ move: { id } }) => id)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('counts a move that cannot miss as the most accurate', () => {
    const rows = [
      row({ id: 'a', accuracy: 100 }, null),
      row({ id: 'b', accuracy: true }, null),
    ].sort(COMPARE_MOVES.accuracy);
    expect(rows[0]!.move.id).toBe('b');
  });
});

describe('trendOf', () => {
  it('reports the direction and ignores rounding noise', () => {
    expect(trendOf(hit(50), hit(40))).toBe('up');
    expect(trendOf(null, hit(40))).toBe('down');
    expect(trendOf(hit(40.01), hit(40))).toBeNull();
    expect(trendOf(null, null)).toBeNull();
  });
});
