import {
  actionSpeed,
  boosted,
  explainStrike,
  inferredLayers,
  mechanicsOf,
  participant,
  projectTurn,
  Refused,
  resolve,
  statsFor,
  strikeDamage,
  strikeInWords,
  support,
  toNumber,
  unpackGeneration,
  vitalsAt,
  withVitalsAt,
  type BattleSpec,
  type ConditionSpec,
  type Knockout,
  type PackedGeneration,
  type PokemonSpec,
  type SideSpec,
} from '@pdz/projector';
import {
  clampPoints,
  createSet,
  fillStats,
  getStatSystem,
  MAX_IV,
  type PokemonSet,
  type StatsTable,
  type StatSystem,
  type StatSystemId,
  toID,
} from '@pdz/sets';
import {
  type BoostId,
  type CalcAnswer,
  type CalcDetail,
  type CalcMove,
  type CalcPokemon,
  type CalcState,
  EMPTY_MOVE,
  MOVE_SLOTS,
  type MoveRef,
  NO_BOOSTS,
  otherSide,
  type SideIndex,
} from './calc.models';

export interface CalculatorData {
  readonly statSystem: StatSystemId;
  readonly generation: PackedGeneration;
}

export interface NamedEntry {
  readonly id: string;
  readonly name: string;
}

export interface MoveEntry extends NamedEntry {
  readonly type: string;
  readonly category: string;
  readonly power: number;
  readonly hits: readonly number[];
}

type Gen = BattleSpec['gen'];
type Battle = ReturnType<typeof resolve>;
type Species = NonNullable<ReturnType<Gen['species']['get']>>;
type Move = NonNullable<ReturnType<Gen['moves']['get']>>;

interface ItemFacts {
  readonly name: string;
  readonly megaStone?: Readonly<Record<string, string>>;
  readonly forcedForme?: string;
  readonly zMove?: true | string;
  readonly zMoveFrom?: string;
  readonly isPokeball?: boolean;
  readonly isPrimalOrb?: boolean;
  readonly itemUser?: readonly string[];
}

const ATTACKER = participant(0, 0);
const DEFENDER = participant(1, 0);

const MOST_USES = 9;
const DEFAULT_LEVEL = 100;
const ROLLS = 16;

const ALLY_ABILITIES = [
  'battery',
  'powerspot',
  'steelyspirit',
  'friendguard',
  'swordofruin',
  'beadsofruin',
  'tabletsofruin',
  'vesselofruin',
  'darkaura',
  'fairyaura',
  'aurabreak',
  'plus',
  'minus',
];

const QUIET_ABILITIES = ['noability', 'honeygather', 'runaway', 'illuminate'];

const FRUSTRATION = 'frustration';

const SPEED_ITEMS = new Set([
  'boosterenergy',
  'choicescarf',
  'ironball',
  'machobrace',
  'poweranklet',
  'powerband',
  'powerbelt',
  'powerbracer',
  'powerlens',
  'powerweight',
  'quickpowder',
]);

const RETURNS_DAMAGE = new Set([
  'bide',
  'comeuppance',
  'counter',
  'metalburst',
  'mirrorcoat',
]);

const HAZARDS: readonly {
  readonly on: (side: CalcState['sides'][number]) => boolean;
  readonly spec: (side: CalcState['sides'][number]) => ConditionSpec;
  readonly label: (side: CalcState['sides'][number]) => string;
}[] = [
  {
    on: (side) => side.stealthRock,
    spec: () => 'stealthrock',
    label: () => 'Stealth Rock',
  },
  {
    on: (side) => side.spikes > 0,
    spec: ({ spikes }) => ({ id: 'spikes', state: { layers: spikes } }),
    label: ({ spikes }) =>
      spikes === 1 ? '1 layer of Spikes' : `${spikes} layers of Spikes`,
  },
];

function byName(a: NamedEntry, b: NamedEntry): number {
  return a.name.localeCompare(b.name);
}

function percentOf(amount: number, whole: number): number {
  return Math.floor((amount / whole) * 1000) / 10;
}

function koLabel(knockout: Knockout | null): string {
  if (!knockout) return `No KO in ${MOST_USES}`;
  const ko = knockout.uses === 1 ? 'OHKO' : `${knockout.uses}HKO`;
  if (knockout.chance.numerator === knockout.chance.denominator) return ko;
  const chance = toNumber(knockout.chance) * 100;
  if (chance < 1) return `<1% ${ko}`;
  if (chance > 99) return `>99% ${ko}`;
  return `${Math.round(chance)}% ${ko}`;
}

function hitCounts(move: Move): readonly number[] {
  const { multihit } = move;
  if (Array.isArray(multihit)) {
    const [least, most] = multihit as [number, number];
    return Array.from({ length: most - least + 1 }, (_, step) => least + step);
  }
  if (typeof multihit === 'number' && move.multiaccuracy)
    return Array.from({ length: multihit }, (_, step) => step + 1);
  return [];
}

function sentence(message: string): string {
  return `${message.charAt(0).toUpperCase()}${message.slice(1)}.`;
}

export class CalcEngine {
  readonly statSystem: StatSystem;
  readonly species: readonly NamedEntry[];
  readonly moves: readonly MoveEntry[];
  readonly items: readonly NamedEntry[];
  readonly abilities: readonly NamedEntry[];
  readonly types: readonly string[];
  readonly allyAbilities: readonly NamedEntry[];
  readonly canTerastallize: boolean;
  readonly fixedLevel: number | null;

  private readonly gen: Gen;
  private readonly knobs: ReturnType<typeof mechanicsOf>['knobs'];
  private readonly moveEntries: ReadonlyMap<string, MoveEntry>;
  private readonly itemFacts: ReadonlyMap<string, ItemFacts>;
  private readonly allies: ReadonlyMap<string, PokemonSpec>;
  private readonly quietAlly: PokemonSpec;
  private readonly idle: string;

  constructor(data: CalculatorData) {
    const { generation } = data;
    this.gen = unpackGeneration(generation);
    this.knobs = mechanicsOf(inferredLayers(this.gen)).knobs;
    this.statSystem = getStatSystem(data.statSystem);
    this.canTerastallize = this.knobs.terastallizes;
    this.fixedLevel = this.knobs.statsAtLevel;

    const named = (entries: object): NamedEntry[] =>
      Object.entries(entries as Record<string, { name: string }>)
        .map(([id, { name }]) => ({ id, name }))
        .sort(byName);
    this.species = named(generation.species);
    this.abilities = named(generation.abilities).filter(
      ({ id }) => id !== 'noability',
    );
    this.itemFacts = new Map(
      Object.entries(generation.items as object as Record<string, ItemFacts>),
    );
    this.items = named(generation.items).filter(
      ({ id }) => !this.itemFacts.get(id)?.isPokeball,
    );
    this.types = [...this.gen.types]
      .map(({ name }) => name as string)
      .filter((name) => name !== '???' && name !== 'Stellar');
    this.moves = [...this.gen.moves]
      .filter(
        ({ category, isZ, isMax }) => category !== 'Status' && !isZ && !isMax,
      )
      .map((move) => ({
        id: toID(move.name),
        name: move.name,
        type: move.type,
        category: move.category,
        power: move.basePower,
        hits: hitCounts(move),
      }))
      .sort(byName);
    this.moveEntries = new Map(this.moves.map((move) => [move.id, move]));
    this.idle = this.gen.moves.get('protect')?.name ?? this.moves[0].name;

    const allies = new Map<string, PokemonSpec>();
    for (const species of this.gen.species)
      for (const name of Object.values(species.abilities)) {
        const id = toID(name);
        if (ALLY_ABILITIES.includes(id) && !allies.has(id))
          allies.set(id, { species: species.name, ability: name });
      }
    this.allies = allies;
    this.allyAbilities = ALLY_ABILITIES.filter((id) => allies.has(id)).map(
      (id) => ({ id, name: this.nameOf('abilities', id) }),
    );
    this.quietAlly = {
      species: this.species[0].id,
      ability: QUIET_ABILITIES.find((id) => this.gen.abilities.get(id)),
    };
  }

  move(id: string | null): MoveEntry | undefined {
    return id ? this.moveEntries.get(id) : undefined;
  }

  nameOf(
    kind: 'species' | 'moves' | 'items' | 'abilities',
    id: string,
  ): string {
    return this.gen[kind].get(id)?.name ?? id;
  }

  baseSpecies(id: string): string {
    return toID(this.gen.species.get(id)?.baseSpecies ?? id);
  }

  typesOf(pokemon: CalcPokemon): readonly string[] {
    return pokemon.types ?? this.gen.species.get(pokemon.id)?.types ?? [];
  }

  genderless(id: string): boolean {
    return this.gen.species.get(id)?.gender === 'N';
  }

  baseStats(pokemon: CalcPokemon): StatsTable {
    const base = this.gen.species.get(pokemon.id)?.baseStats ?? fillStats(1);
    return { ...base, ...pokemon.baseStats };
  }

  abilitiesOf(id: string): readonly NamedEntry[] {
    const own = Object.values(this.gen.species.get(id)?.abilities ?? {});
    return [...new Set(own)].map((name) => ({ id: toID(name), name }));
  }

  stats(pokemon: CalcPokemon): StatsTable {
    const species = this.gen.species.get(pokemon.id);
    const nature =
      this.gen.natures.get(pokemon.nature) ?? this.gen.natures.get('serious');
    if (!species || !nature) return fillStats(1);
    return statsFor(
      this.knobs,
      this.gen,
      { ...species, baseStats: this.baseStats(pokemon) } as Species,
      pokemon.level,
      nature,
      pokemon.points,
      pokemon.ivs,
    );
  }

  boostedStat(value: number, stages: number): number {
    return boosted(value, stages);
  }

  create(id: string): CalcPokemon | null {
    const species = this.gen.species.get(id);
    if (!species) return null;
    return {
      id: species.id,
      level: this.fixedLevel ?? DEFAULT_LEVEL,
      gender:
        species.gender === 'M' || species.gender === 'F' ? species.gender : '',
      nature: 'Serious',
      points: fillStats(0),
      ivs: fillStats(MAX_IV),
      ability: toID(species.abilities['0']),
      item: this.requiredItem(species),
      teraType: this.requiredTera(species) ?? species.types[0],
      terastallized: false,
      happiness: 255,
      hp: null,
      status: '',
      toxicTurns: 1,
      boosts: NO_BOOSTS,
      moves: Array.from({ length: MOVE_SLOTS }, () => EMPTY_MOVE),
      types: null,
      baseStats: {},
      fallenAllies: 0,
      flashFire: false,
      charged: false,
      slowStart: true,
      justSwitchedIn: false,
    };
  }

  fromSet(set: PokemonSet): CalcPokemon | null {
    const made = this.create(set.id);
    if (!made) return null;
    return this.fit({
      ...made,
      level: this.fixedLevel ?? set.level,
      gender: made.gender || set.gender,
      nature: set.nature ?? made.nature,
      points: this.statSystem.field === 'sps' ? set.sps : set.evs,
      ivs: set.ivs,
      ability: set.ability ?? made.ability,
      item: set.item ?? made.item,
      teraType: set.teraType ?? made.teraType,
      happiness: set.happiness,
      moves: set.moves.map((id) => ({ ...EMPTY_MOVE, id })),
    });
  }

  toSet(pokemon: CalcPokemon): PokemonSet {
    return createSet({
      id: pokemon.id,
      level: pokemon.level,
      gender: pokemon.gender,
      nature: pokemon.nature,
      ability: pokemon.ability,
      item: pokemon.item ?? undefined,
      teraType: this.canTerastallize ? pokemon.teraType : undefined,
      happiness: pokemon.happiness,
      ivs: pokemon.ivs,
      [this.statSystem.field]: pokemon.points,
      moves: pokemon.moves.map(({ id }) => id),
    });
  }

  withSet(pokemon: CalcPokemon, set: PokemonSet): CalcPokemon {
    return {
      ...pokemon,
      nature: set.nature ?? 'Serious',
      points: this.statSystem.field === 'sps' ? set.sps : set.evs,
      ivs: set.ivs,
      ability: set.ability ?? pokemon.ability,
      item: set.item ?? null,
      teraType: set.teraType ?? pokemon.teraType,
      moves: set.moves.map((id, slot) =>
        pokemon.moves[slot]?.id === id
          ? pokemon.moves[slot]
          : { ...EMPTY_MOVE, id },
      ),
    };
  }

  moveTypes(pokemon: CalcPokemon): readonly string[] {
    return pokemon.moves.flatMap((move) => {
      const used =
        (move.zMove && this.zMoveFor(pokemon, move)) || this.move(move.id);
      return used ? [move.type ?? used.type] : [];
    });
  }

  fit(pokemon: CalcPokemon): CalcPokemon | null {
    const made = this.create(pokemon.id);
    if (!made) return null;
    const points = { ...made.points, ...pokemon.points };
    for (const stat of Object.keys(points) as (keyof StatsTable)[])
      points[stat] = clampPoints(points[stat], this.statSystem);
    const fitted: CalcPokemon = {
      ...made,
      ...pokemon,
      level: this.fixedLevel ?? pokemon.level,
      points,
      ability: this.gen.abilities.get(pokemon.ability)
        ? pokemon.ability
        : made.ability,
      item:
        pokemon.item && this.gen.items.get(pokemon.item)
          ? pokemon.item
          : made.item,
      terastallized: this.canTerastallize && pokemon.terastallized,
      moves: Array.from({ length: MOVE_SLOTS }, (_, slot) => {
        const move = pokemon.moves[slot];
        return move && this.move(move.id)
          ? { ...EMPTY_MOVE, ...move }
          : EMPTY_MOVE;
      }),
    };
    const { hp } = this.stats(fitted);
    return {
      ...fitted,
      hp: fitted.hp !== null && fitted.hp < hp ? fitted.hp : null,
    };
  }

  fitState(state: CalcState): CalcState {
    const [first, second] = state.pokemon;
    return {
      ...state,
      pokemon: [first && this.fit(first), second && this.fit(second)],
    };
  }

  zMoveFor(pokemon: CalcPokemon, move: CalcMove): MoveEntry | null {
    const entry = this.move(move.id);
    const item = pokemon.item && this.itemFacts.get(pokemon.item);
    if (!entry || !item || !item.zMove) return null;
    const found =
      typeof item.zMove === 'string'
        ? item.zMoveFrom === entry.name && this.gen.moves.get(item.zMove)
        : [...this.gen.moves].find(
            ({ isZ, type }) => isZ === pokemon.item && type === entry.type,
          );
    if (!found) return null;
    const base = this.gen.moves.get(entry.id) as unknown as {
      zMove?: { basePower?: number };
    };
    const generic = found.basePower <= 1;
    return {
      id: toID(found.name),
      name: found.name,
      type: found.type,
      category: generic ? entry.category : found.category,
      power: generic ? (base.zMove?.basePower ?? 0) : found.basePower,
      hits: [],
    };
  }

  entered(state: CalcState): CalcState | null {
    const [first, second] = state.pokemon;
    if (!first || !second) return null;
    const cleared = [first, second].map((pokemon) => ({
      ...pokemon,
      status: '' as const,
      boosts: NO_BOOSTS,
      hp: null,
      item: null,
    }));
    const boosts = [{ ...NO_BOOSTS }, { ...NO_BOOSTS }];
    let field = { ...state.field, weather: '', terrain: '' };
    const order: SideIndex[] =
      this.stats(first).spe >= this.stats(second).spe ? [0, 1] : [1, 0];
    try {
      for (const side of order) {
        const run = (entrant: PokemonSpec) =>
          support(
            projectTurn(
              resolve({
                gen: this.gen,
                p1: this.arriving(entrant),
                p2: {
                  team: this.spec(cleared[otherSide(side)]),
                  action: this.idle,
                },
                field: this.field({ ...state, field }),
              }),
            ),
          )[0].value.vitals;
        const met = run(this.spec(cleared[side]));
        const alone = run(this.quietAlly);
        for (const stat of Object.keys(NO_BOOSTS) as BoostId[]) {
          boosts[side][stat] += met.sides[0].pokemon[1]!.boosts[stat];
          boosts[otherSide(side)][stat] +=
            met.sides[1].pokemon[0]!.boosts[stat] -
            alone.sides[1].pokemon[0]!.boosts[stat];
        }
        field = {
          ...field,
          weather: met.field.weather?.id ?? '',
          terrain: met.field.terrain?.id ?? '',
        };
      }
    } catch (error) {
      if (error instanceof Refused) return null;
      throw error;
    }
    return {
      ...state,
      field,
      pokemon: [
        { ...first, boosts: boosts[0] },
        { ...second, boosts: boosts[1] },
      ],
    };
  }

  speed(state: CalcState, side: SideIndex): number | null {
    const pokemon = state.pokemon[side];
    if (!pokemon) return null;
    const idleItem = !!pokemon.item && !SPEED_ITEMS.has(pokemon.item);
    try {
      const battle = resolve({
        gen: this.gen,
        p1: {
          team: this.spec(idleItem ? { ...pokemon, item: null } : pokemon),
          action: this.idle,
          conditions: this.conditions(state, side),
        },
        p2: { team: this.quietAlly, action: this.idle },
        field: this.field(state),
      });
      return actionSpeed(battle, ATTACKER);
    } catch (error) {
      if (error instanceof Refused) return null;
      throw error;
    }
  }

  answer(state: CalcState, ref: MoveRef): CalcAnswer | null {
    const shown = this.shownMove(state, ref);
    if (!shown) return null;
    const { name, type } = shown;
    try {
      const staged = this.staged(state, ref);
      if (!staged) return null;
      if (staged.fallen)
        return {
          kind: 'refused',
          name,
          type,
          reason: 'The hazards knock the target out first.',
        };
      const {
        least,
        most,
        knockout,
        maxhp: whole,
      } = explainStrike(staged.battle, ATTACKER, {
        factors: false,
        within: MOST_USES,
      });
      const [low, high] = [percentOf(least, whole), percentOf(most, whole)];
      return {
        kind: 'hit',
        name,
        type,
        min: least,
        max: most,
        percent: low === high ? `${low}%` : `${low} - ${high}%`,
        maxPercent: high,
        ko: most === 0 ? 'No damage' : koLabel(knockout),
        kills:
          knockout?.uses === 1 &&
          knockout.chance.numerator === knockout.chance.denominator,
      };
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      return {
        kind: 'refused',
        name,
        type,
        reason: this.reason(state, ref, error),
      };
    }
  }

  detail(state: CalcState, ref: MoveRef): CalcDetail | null {
    const pokemon = state.pokemon[ref.side];
    const move = pokemon?.moves[ref.slot];
    if (!pokemon || !move) return null;
    try {
      const staged = this.staged(state, ref);
      if (!staged || staged.fallen) return null;
      const explained = explainStrike(staged.battle, ATTACKER, {
        within: MOST_USES,
      });
      const notes = [
        ...(move.crit ? ['critical hit'] : []),
        ...(move.hits !== null ? [`${move.hits} hits`] : []),
        ...(move.power !== null ? [`${move.power} BP`] : []),
        ...(staged.hazards.length
          ? [`after ${staged.hazards.join(' and ')}`]
          : []),
      ];
      return {
        text: [strikeInWords(explained), ...notes].join(', '),
        rolls: this.rolls(staged.battle),
      };
    } catch (error) {
      if (error instanceof Refused) return null;
      throw error;
    }
  }

  private reason(state: CalcState, ref: MoveRef, error: Refused): string {
    const id = state.pokemon[ref.side]?.moves[ref.slot].id;
    if (id && RETURNS_DAMAGE.has(id))
      return 'Needs a damaging move from the other side to answer.';
    return sentence(error.message);
  }

  private shownMove(
    state: CalcState,
    { side, slot }: MoveRef,
  ): MoveEntry | null {
    const pokemon = state.pokemon[side];
    const move = pokemon?.moves[slot];
    const entry = this.move(move?.id ?? null);
    if (!pokemon || !move || !entry) return null;
    const used = (move.zMove && this.zMoveFor(pokemon, move)) || entry;
    return { ...used, type: move.type ?? used.type };
  }

  private rolls(battle: Battle): readonly number[] {
    const outcomes = [...support(strikeDamage(battle, ATTACKER))].sort(
      (a, b) => a.value - b.value,
    );
    const rolls = outcomes.flatMap(({ value, probability }) => {
      const count = toNumber(probability) * ROLLS;
      return Number.isInteger(count) ? Array<number>(count).fill(value) : [];
    });
    return rolls.length === ROLLS ? rolls : [];
  }

  private staged(
    state: CalcState,
    ref: MoveRef,
  ): { battle: Battle; hazards: string[]; fallen: boolean } | null {
    const foeSide = otherSide(ref.side);
    const user = state.pokemon[ref.side];
    const foe = state.pokemon[foeSide];
    const move = user?.moves[ref.slot];
    if (!user || !foe || !move?.id) return null;

    const { gen, name } = this.adjusted(user, move);
    const target = this.spec(foe);
    const hazards = HAZARDS.filter(({ on }) => on(state.sides[foeSide]));
    const full = this.stats(foe).hp;
    const before = target.hp ?? full;
    const hp = hazards.length
      ? this.hpAfterEntry(
          target,
          before,
          hazards.map(({ spec }) => spec(state.sides[foeSide])),
        )
      : before;
    if (hp <= 0) return { battle: null as never, hazards: [], fallen: true };

    const paired =
      state.field.doubles &&
      state.sides.some(({ allyAbility }) => this.allies.has(allyAbility));
    const attacker = this.spec(
      move.id === FRUSTRATION ? { ...user, happiness: 0 } : user,
      state.sides[ref.side],
      state.field.doubles,
    );
    const defender = {
      ...target,
      hp,
      ...(state.sides[foeSide].substitute && {
        volatiles: [...(target.volatiles ?? []), 'substitute'],
      }),
    };
    const battle = resolve({
      gen,
      gameType: state.field.doubles ? 'doubles' : 'singles',
      p1: {
        ...this.lineup(attacker, state, ref.side, paired, user.fallenAllies),
        action: paired
          ? [{ move: name, target: { side: 1, position: 0 } }, this.idle]
          : name,
      },
      p2: {
        ...this.lineup(defender, state, foeSide, paired, foe.fallenAllies),
        action: paired
          ? [
              { move: this.replyTo(foe), target: { side: 0, position: 0 } },
              this.idle,
            ]
          : this.replyTo(foe),
      },
      field: this.field(state),
    });
    return {
      battle: this.touched(battle, user, foe),
      hazards:
        hp < before
          ? hazards.map(({ label }) => label(state.sides[foeSide]))
          : [],
      fallen: false,
    };
  }

  private touched(battle: Battle, user: CalcPokemon, foe: CalcPokemon): Battle {
    let next = battle;
    for (const [place, pokemon] of [
      [ATTACKER, user],
      [DEFENDER, foe],
    ] as const) {
      const vitals = vitalsAt(next, place);
      const retyped = pokemon.types && !vitals.terastallized;
      const arrived = pokemon.justSwitchedIn && place === DEFENDER;
      if (!retyped && !arrived) continue;
      next = withVitalsAt(next, place, {
        ...vitals,
        ...(retyped && { types: pokemon.types as typeof vitals.types }),
        ...(arrived && { activeTurns: 0 }),
      });
    }
    return next;
  }

  private replyTo(foe: CalcPokemon): string {
    const known = foe.moves.find(
      ({ id }) => this.move(id) && !RETURNS_DAMAGE.has(id!),
    );
    return known?.id ?? this.idle;
  }

  private lineup(
    pokemon: PokemonSpec,
    state: CalcState,
    side: SideIndex,
    paired: boolean,
    fallenAllies: number,
  ): Pick<SideSpec, 'team' | 'active' | 'conditions'> {
    const partner =
      this.allies.get(state.sides[side].allyAbility) ?? this.quietAlly;
    const fallen = Array.from({ length: fallenAllies }, () => ({
      ...this.quietAlly,
      hp: 0,
    }));
    return {
      team: [pokemon, ...(paired ? [partner] : []), ...fallen],
      active: paired ? [0, 1] : [0],
      conditions: this.conditions(state, side),
    };
  }

  private conditions(state: CalcState, side: SideIndex): ConditionSpec[] {
    const { reflect, lightScreen, auroraVeil, tailwind } = state.sides[side];
    return [
      ...(reflect ? ['reflect'] : []),
      ...(lightScreen ? ['lightscreen'] : []),
      ...(auroraVeil ? ['auroraveil'] : []),
      ...(tailwind ? ['tailwind'] : []),
    ];
  }

  private field({ field }: CalcState): BattleSpec['field'] {
    return {
      ...(field.weather && { weather: field.weather }),
      ...(field.terrain && { terrain: field.terrain }),
      pseudoWeather: field.rooms,
    };
  }

  private spec(
    pokemon: CalcPokemon,
    side?: CalcState['sides'][number],
    doubles = false,
  ): PokemonSpec {
    const { ability, hp, status } = pokemon;
    const volatiles = [
      ...(pokemon.flashFire && ability === 'flashfire' ? ['flashfire'] : []),
      ...(pokemon.charged ? ['charge'] : []),
      ...(side?.helpingHand && doubles ? ['helpinghand'] : []),
    ];
    const restated = Object.keys(pokemon.baseStats).length > 0;
    return {
      species: pokemon.id,
      level: pokemon.level,
      nature: pokemon.nature,
      evs: pokemon.points,
      ivs: pokemon.ivs,
      gender: pokemon.gender || 'N',
      happiness: pokemon.happiness,
      ability,
      boosts: pokemon.boosts,
      volatiles,
      ...(restated && { stats: this.stats(pokemon) }),
      ...(pokemon.item && { item: pokemon.item }),
      ...(hp !== null && { hp }),
      ...(this.canTerastallize && {
        teraType: pokemon.teraType,
        terastallized: pokemon.terastallized,
      }),
      ...(status && { status: this.statusSpec(pokemon) }),
      ...(ability === 'supremeoverlord' && {
        abilityState: { fallen: pokemon.fallenAllies },
      }),
      ...(ability === 'slowstart' &&
        !pokemon.slowStart && { abilityState: { counter: 0 } }),
    };
  }

  private statusSpec({ status, toxicTurns }: CalcPokemon): ConditionSpec {
    if (status === 'tox') return { id: 'tox', state: { stage: toxicTurns } };
    if (status === 'slp')
      return { id: 'slp', state: { time: 2, startTime: 3 } };
    return status;
  }

  private arriving(member: PokemonSpec): SideSpec {
    return { team: [this.quietAlly, member], action: { switch: 1 } };
  }

  private hpAfterEntry(
    target: PokemonSpec,
    hp: number,
    hazards: ConditionSpec[],
  ): number {
    const keepsItem = ['heavydutyboots', 'airballoon', 'ironball'].includes(
      target.item ?? '',
    );
    const battle = resolve({
      gen: this.gen,
      p1: this.arriving(this.quietAlly),
      p2: {
        ...this.arriving({
          ...target,
          hp,
          item: keepsItem ? target.item : undefined,
          status: undefined,
          volatiles: [],
        }),
        conditions: hazards,
      },
    });
    return Math.min(
      ...support(projectTurn(battle)).map(
        ({ value }) => value.vitals.sides[1].pokemon[1]!.hp,
      ),
    );
  }

  private adjusted(
    pokemon: CalcPokemon,
    move: CalcMove,
  ): { gen: Gen; name: string } {
    const zMove = move.zMove ? this.zMoveFor(pokemon, move) : null;
    const id = zMove?.id ?? move.id!;
    const known = this.gen.moves.get(id)!;
    const change: Record<string, unknown> = {
      ...(zMove && { basePower: zMove.power, category: zMove.category }),
      ...(move.crit && { willCrit: true }),
      ...(move.hits !== null && !zMove && { multihit: move.hits }),
      ...(move.power !== null && { basePower: move.power }),
      ...(move.type && { type: move.type }),
      ...(move.category && { category: move.category }),
    };
    if (Object.keys(change).length === 0) return { gen: this.gen, name: id };
    const altered = { ...known, ...change } as Move;
    const { moves } = this.gen;
    return {
      name: id,
      gen: {
        ...this.gen,
        moves: {
          get: (name: string) =>
            toID(name) === id ? altered : moves.get(name),
          [Symbol.iterator]: () => moves[Symbol.iterator](),
        },
      } as unknown as Gen,
    };
  }

  private requiredItem(species: Species): string | null {
    for (const [id, item] of this.itemFacts) {
      if (Object.values(item.megaStone ?? {}).includes(species.name)) return id;
      if (item.forcedForme === species.name && !item.zMove) return id;
      if (
        item.isPrimalOrb &&
        species.name !== species.baseSpecies &&
        item.itemUser?.includes(species.baseSpecies)
      )
        return id;
    }
    return null;
  }

  private requiredTera(species: Species): string | undefined {
    return (species as unknown as { requiredTeraType?: string })
      .requiredTeraType;
  }
}
