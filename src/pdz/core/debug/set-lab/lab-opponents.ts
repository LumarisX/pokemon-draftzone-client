import { importSetInto, type PokemonSet, type StatSystem } from '@pdz/sets';

const TEXT = [
  `Landorus-Therian @ Leftovers
Ability: Intimidate
EVs: 252 HP / 4 Atk / 252 Def
Impish Nature
- Earthquake
- U-turn
- Stone Edge
- Stealth Rock`,
  `Gholdengo @ Choice Specs
Ability: Good as Gold
EVs: 4 HP / 252 SpA / 252 Spe
Timid Nature
- Make It Rain
- Shadow Ball
- Focus Blast
- Trick`,
  `Dragapult @ Life Orb
Ability: Infiltrator
EVs: 128 Atk / 128 SpA / 252 Spe
Naive Nature
- Dragon Darts
- Draco Meteor
- Shadow Ball
- U-turn`,
  `Slowking @ Heavy-Duty Boots
Ability: Regenerator
EVs: 252 HP / 252 SpD
Calm Nature
- Psyshock
- Scald
- Ice Beam
- Slack Off`,
];

export function labOpponents(system: StatSystem): PokemonSet[] {
  return TEXT.map((text) => importSetInto(text, system)).filter(
    (set): set is PokemonSet => !!set,
  );
}
