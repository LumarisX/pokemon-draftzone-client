import type { LearnsetMove } from '@pdz/features/teambuilder/data/teambuilder.models';
import type { Hit } from './damage';

export type MoveSort = 'best' | 'name' | 'type' | 'power' | 'accuracy';

export interface MoveRow {
  readonly move: LearnsetMove;
  readonly hit: Hit | null;
  readonly chosen: boolean;
}

const clean = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

export function matchesMove(move: LearnsetMove, term: string): boolean {
  const inverse = term.startsWith('!');
  const needle = clean(term);
  if (!needle) return true;
  const found = [move.name, move.type, move.category, ...move.tags].some(
    (text) => clean(text).includes(needle),
  );
  return found !== inverse;
}

const accuracyOf = (move: LearnsetMove) =>
  move.accuracy === true ? 101 : move.accuracy;

const best = (a: MoveRow, b: MoveRow) =>
  (b.hit?.average ?? -1) - (a.hit?.average ?? -1) ||
  b.move.strength - a.move.strength;

export const COMPARE_MOVES: Record<
  MoveSort,
  (a: MoveRow, b: MoveRow) => number
> = {
  best,
  name: (a, b) => a.move.name.localeCompare(b.move.name),
  type: (a, b) => a.move.type.localeCompare(b.move.type) || best(a, b),
  power: (a, b) => b.move.basePower - a.move.basePower,
  accuracy: (a, b) => accuracyOf(b.move) - accuracyOf(a.move),
};
