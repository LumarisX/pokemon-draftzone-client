import {
  KoGraphPokemon,
  KoGraphRosters,
} from '@pdz/shared/widgets/ko-score/ko-graph.component';
import {
  KoGraph,
  KoSheets,
  KoSide,
  koGraphFromStatuses,
  koKey,
} from '@pdz/shared/widgets/ko-score/ko-graph.model';
import { KoRecapGame } from '@pdz/shared/widgets/ko-score/ko-recap.component';
import { MatchKo } from '@pdz/features/drafts/matchup-overview/matchup.model';

const mon = (id: string, name: string): KoGraphPokemon => ({ id, name });

export const LAB_SIDE_NAMES: Record<KoSide, string> = {
  side1: 'Tidal Tyrants of the Northern Coast',
  side2: 'Volt Vanguard',
};

export const LAB_ROSTERS: KoGraphRosters = {
  side1: [
    mon('dragapult', 'Dragapult'),
    mon('garchomp', 'Garchomp'),
    mon('kingambit', 'Kingambit'),
    mon('rotomwash', 'Rotom-Wash'),
    mon('clefable', 'Clefable'),
    mon('gliscor', 'Gliscor'),
    mon('tinglu', 'Ting-Lu'),
    mon('ironvaliant', 'Iron Valiant'),
    mon('slowkinggalar', 'Slowking-Galar'),
    mon('hatterene', 'Hatterene'),
  ],
  side2: [
    mon('greattusk', 'Great Tusk'),
    mon('gholdengo', 'Gholdengo'),
    mon('ironmoth', 'Iron Moth'),
    mon('corviknight', 'Corviknight'),
    mon('toxapex', 'Toxapex'),
    mon('meowscarada', 'Meowscarada'),
    mon('landorustherian', 'Landorus-Therian'),
    mon('amoonguss', 'Amoonguss'),
    mon('heatran', 'Heatran'),
    mon('primarina', 'Primarina'),
  ],
};

export type LabSample = { sheets: KoSheets; games: KoGraph[] };

const sideOf = (id: string): KoSide =>
  LAB_ROSTERS.side1.some((entry) => entry.id === id) ? 'side1' : 'side2';

const ko = (
  victim: string,
  attacker: string | null,
  indirect = false,
  note?: string,
): MatchKo => {
  const ref = (id: string) => ({
    team: sideOf(id) === 'side1' ? ('a' as const) : ('b' as const),
    pokemon: id,
  });
  return {
    victim: ref(victim),
    ...(attacker ? { attacker: ref(attacker) } : {}),
    indirect,
    ...(note ? { note } : {}),
  };
};

function sheets(side1: string[], side2: string[]): KoSheets {
  return {
    side1: side1.map((id) => koKey('side1', id)),
    side2: side2.map((id) => koKey('side2', id)),
  };
}

function game(
  sheet: KoSheets,
  brought: readonly string[],
  survived: readonly string[],
  kos: MatchKo[],
): KoGraph {
  const entries = [...sheet.side1, ...sheet.side2].map((key) => {
    const id = key.slice(key.indexOf(':') + 1);
    return {
      key,
      status: !brought.includes(id)
        ? null
        : survived.includes(id)
          ? ('survived' as const)
          : ('fainted' as const),
    };
  });
  return koGraphFromStatuses(entries, kos);
}

const SINGLES_SIDE1 = ['dragapult', 'garchomp', 'kingambit', 'rotomwash', 'clefable', 'gliscor'];
const SINGLES_SIDE2 = ['greattusk', 'gholdengo', 'ironmoth', 'corviknight', 'toxapex', 'meowscarada'];

export function singlesSample(): LabSample {
  const sheet = sheets(SINGLES_SIDE1, SINGLES_SIDE2);
  const all = [...SINGLES_SIDE1, ...SINGLES_SIDE2];
  return {
    sheets: sheet,
    games: [
      game(sheet, all, ['dragapult', 'kingambit'], [
        ko('greattusk', 'dragapult', false, 'Shadow Ball'),
        ko('gholdengo', 'kingambit', false, 'Sucker Punch'),
        ko('garchomp', 'ironmoth'),
        ko('ironmoth', 'dragapult', true, 'Stealth Rock damage after a long fight'),
        ko('rotomwash', 'meowscarada', false, 'Flower Trick'),
        ko('meowscarada', 'kingambit'),
        ko('clefable', 'gliscor', false, 'Earthquake'),
        ko('gliscor', 'gliscor', false, 'Toxic Orb'),
        ko('corviknight', 'kingambit'),
        ko('toxapex', 'dragapult'),
      ]),
      game(sheet, all, ['greattusk'], [
        ko('dragapult', 'greattusk', false, 'Headlong Rush'),
        ko('garchomp', 'gholdengo', false, 'Make It Rain'),
        ko('gholdengo', 'kingambit', false, 'Kowtow Cleave'),
        ko('kingambit', 'greattusk', false, 'Close Combat'),
        ko('ironmoth', 'rotomwash', false, 'Hydro Pump'),
        ko('rotomwash', 'meowscarada'),
        ko('meowscarada', 'clefable', false, 'Moonblast'),
        ko('corviknight', 'clefable', true, 'Stealth Rock'),
        ko('clefable', 'toxapex', true, 'Toxic'),
        ko('toxapex', 'gliscor', false, 'Earthquake'),
        ko('gliscor', 'greattusk'),
      ]),
    ],
  };
}

export function recapSamples(): KoRecapGame[] {
  const recap = ({ sheets, games }: LabSample): KoRecapGame => {
    const roster = (side: KoSide) =>
      LAB_ROSTERS[side].filter((entry) =>
        sheets[side].includes(koKey(side, entry.id)),
      );
    return {
      rosters: { side1: roster('side1'), side2: roster('side2') },
      graph: games[0],
      kills: null,
    };
  };
  const doubles = recap(doublesSample());
  return [
    recap(singlesSample()),
    doubles,
    {
      ...doubles,
      graph: { ...doubles.graph, edges: [] },
      kills: {
        [koKey('side1', 'kingambit')]: 3,
        [koKey('side2', 'gholdengo')]: 2,
      },
    },
  ];
}

export function doublesSample(): LabSample {
  const sheet = sheets(
    ['dragapult', 'kingambit', 'tinglu', 'ironvaliant', 'hatterene', 'gliscor'],
    ['landorustherian', 'amoonguss', 'heatran', 'primarina', 'gholdengo', 'greattusk'],
  );
  return {
    sheets: sheet,
    games: [
      game(
        sheet,
        ['dragapult', 'kingambit', 'tinglu', 'hatterene', 'landorustherian', 'amoonguss', 'heatran', 'gholdengo'],
        ['kingambit'],
        [
          ko('amoonguss', 'dragapult'),
          ko('landorustherian', 'hatterene', false, 'Dazzling Gleam'),
          ko('heatran', 'tinglu', false, 'Earthquake'),
          ko('gholdengo', 'kingambit', false, 'Kowtow Cleave'),
          ko('dragapult', 'heatran', false, 'Heat Wave'),
          ko('tinglu', 'gholdengo', false, 'Make It Rain'),
          ko('hatterene', 'gholdengo'),
        ],
      ),
      game(
        sheet,
        ['dragapult', 'ironvaliant', 'gliscor', 'kingambit', 'landorustherian', 'greattusk', 'primarina', 'amoonguss'],
        ['primarina', 'amoonguss'],
        [
          ko('dragapult', 'primarina', false, 'Moonblast'),
          ko('ironvaliant', 'greattusk', false, 'Headlong Rush'),
          ko('gliscor', 'primarina', false, 'Hydro Pump'),
          ko('kingambit', 'greattusk', false, 'Close Combat'),
          ko('landorustherian', 'ironvaliant', false, 'Moonblast'),
          ko('greattusk', 'dragapult'),
        ],
      ),
    ],
  };
}
