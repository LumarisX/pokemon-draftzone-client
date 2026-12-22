import { OrderProgression } from './settings-schema';

export interface PickOrderTeam {
  shown: boolean;
  picks: { x: number; y: number }[];
  path: string;
}

export interface PickOrderDiagram {
  teams: PickOrderTeam[];
  width: number;
  height: number;
}

const COLUMN = 18;
const ROW = 9;
const EDGE = 4;
const SEATS = ['3', '2', '1', '0'];
const SHOWN_SEAT = '0';

const ROUNDS: Record<OrderProgression, readonly string[]> = {
  snake: ['0123', '3210', '0123', '3210', '0123', '3210', '0123', '3210'],
  linear: ['0123', '0123', '0123', '0123', '0123', '0123', '0123', '0123'],
  thuemorse: ['0123', '3210', '3210', '0123', '2130', '0312', '0312', '2130'],
};

export function pickOrderDiagram(
  progression: OrderProgression,
): PickOrderDiagram {
  const rounds = ROUNDS[progression];
  const teams = SEATS.map((seat) => {
    const picks = rounds.map((seats, round) => ({
      x: EDGE + round * COLUMN,
      y: EDGE + seats.indexOf(seat) * ROW,
    }));
    return {
      shown: seat === SHOWN_SEAT,
      picks,
      path: `M ${picks.map(({ x, y }) => `${x} ${y}`).join(' L ')}`,
    };
  });
  return {
    teams,
    width: 2 * EDGE + (rounds.length - 1) * COLUMN,
    height: 2 * EDGE + (SEATS.length - 1) * ROW,
  };
}
