import { formatScore } from '@pdz/shared/data';
import { FitAxis, FitNote, FitSide } from './rank-by-fit';

export type NoteGlyph = { icon: string; svg?: boolean };

const AXIS_WORD: Readonly<Record<FitAxis, string>> = {
  power: 'Power',
  bulk: 'Bulk',
  speed: 'Speed',
};

const AXIS_ICON: Readonly<Record<FitAxis, string>> = {
  power: 'swords',
  bulk: 'shield',
  speed: 'bolt',
};

const SIDE_WORD: Readonly<Record<FitSide, string>> = {
  physical: 'Physical',
  special: 'Special',
};

const ARCHETYPE_ROLE: Readonly<Record<string, string>> = {
  Broken: 'Ace',
  'Slow Powerhouses': 'Powerhouse',
  'Fast Attackers': 'Sweeper',
  Walls: 'Wall',
  Speedsters: 'Speedster',
  'All-Rounders': 'All-Rounder',
};

export function roleOf(archetype: string): string {
  return ARCHETYPE_ROLE[archetype] ?? archetype;
}

export function noteSentence(note: FitNote): string {
  switch (note.kind) {
    case 'raises':
      return `Raises your team's ${AXIS_WORD[note.axis]} (average ${formatScore(note.average)})`;
    case 'covers':
      return `Covers your shared ${note.types.join(', ')} weakness`;
    case 'attacker':
      return `${SIDE_WORD[note.side]} attacker, your team leans the other way`;
    case 'wall':
      return `Takes ${note.side} hits, where your team is soft`;
    case 'adds':
      return `Adds a ${roleOf(note.archetype)}, a role your team lacks`;
    case 'value':
      return `Strong for ${note.cost} points`;
  }
}

export function noteWord(note: FitNote): string {
  switch (note.kind) {
    case 'raises':
      return `+${AXIS_WORD[note.axis]}`;
    case 'covers':
      return note.types.slice(0, 2).join(' ');
    case 'attacker':
      return SIDE_WORD[note.side];
    case 'wall':
      return `${note.side === 'physical' ? 'Phys.' : 'Spec.'} Wall`;
    case 'adds':
      return roleOf(note.archetype);
    case 'value':
      return 'Value';
  }
}

export function noteGlyph(note: FitNote): NoteGlyph {
  switch (note.kind) {
    case 'raises':
      return { icon: AXIS_ICON[note.axis] };
    case 'covers':
      return { icon: 'verified_user' };
    case 'attacker':
      return { icon: note.side, svg: true };
    case 'wall':
      return { icon: 'shield' };
    case 'adds':
      return { icon: 'extension' };
    case 'value':
      return { icon: 'savings' };
  }
}

export function coveredTypes(notes: readonly FitNote[]): string[] {
  return notes.flatMap((note) => (note.kind === 'covers' ? note.types : []));
}
