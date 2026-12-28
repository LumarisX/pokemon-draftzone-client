import { type SetOptions, createSet } from '@pdz/sets';
import { parseDemoUrl } from './demo-league';

export const DEMO_TEAM_MATCHUP = 'week-5-4';

const TEAM: readonly SetOptions[] = [
  {
    id: 'dragapult',
    ability: 'infiltrator',
    item: 'choicespecs',
    nature: 'Timid',
    moves: ['dracometeor', 'shadowball', 'flamethrower', 'uturn'],
    evs: { hp: 0, atk: 0, def: 4, spa: 252, spd: 0, spe: 252 },
  },
  {
    id: 'garchomp',
    ability: 'roughskin',
    item: 'rockyhelmet',
    nature: 'Jolly',
    moves: ['stealthrock', 'earthquake', 'dragontail', 'spikes'],
    evs: { hp: 252, atk: 4, def: 0, spa: 0, spd: 0, spe: 252 },
  },
  {
    id: 'kingambit',
    ability: 'supremeoverlord',
    item: 'leftovers',
    nature: 'Adamant',
    moves: ['swordsdance', 'kowtowcleave', 'suckerpunch', 'ironhead'],
    evs: { hp: 252, atk: 252, def: 0, spa: 0, spd: 4, spe: 0 },
  },
  {
    id: 'volcarona',
    ability: 'flamebody',
    item: 'heavydutyboots',
    nature: 'Timid',
    moves: ['quiverdance', 'fierydance', 'gigadrain', 'bugbuzz'],
    evs: { hp: 0, atk: 0, def: 4, spa: 252, spd: 0, spe: 252 },
  },
  {
    id: 'rotomwash',
    ability: 'levitate',
    item: 'leftovers',
    nature: 'Bold',
    moves: ['hydropump', 'voltswitch', 'willowisp', 'thunderbolt'],
    evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
  },
  {
    id: 'gliscor',
    ability: 'poisonheal',
    item: 'toxicorb',
    nature: 'Impish',
    moves: ['earthquake', 'knockoff', 'protect', 'toxic'],
    evs: { hp: 244, atk: 0, def: 252, spa: 0, spd: 12, spe: 0 },
  },
];

export function demoTeamFor(url: string, matchupId: string, level: number) {
  return parseDemoUrl(url)?.view === 'coach' && matchupId === DEMO_TEAM_MATCHUP
    ? {
        sets: TEAM.map((set) => createSet({ ...set, level })),
        foes: null,
        chosen: TEAM.map((_, index) => index),
      }
    : undefined;
}
