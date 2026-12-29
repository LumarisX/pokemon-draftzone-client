import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Field } from '@smogon/calc/dist/adaptable';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import type {
  MatchupData,
  SpeedChart,
  SummaryPokemon,
} from '@pdz/features/drafts/matchup-overview/matchup-interface';
import {
  DamageCalc,
  type Fighter,
  type Hit,
  isDependable,
  speedOf,
} from '@pdz/features/teambuilder/calc/damage';
import { koChanges } from '@pdz/features/teambuilder/calc/ko-changes';
import { paceSet } from '@pdz/features/teambuilder/calc/pace';
import {
  defaultSpread,
  spreadFor,
  type SpreadId,
  spreadOf,
  SPREADS,
} from '@pdz/shared/widgets/set-editor/spreads';
import type { MoveKoChanges } from '@pdz/features/teambuilder/state/matchup-store';
import type {
  CalcData,
  Forme,
  LearnsetMove,
  TeambuilderItem,
} from '@pdz/features/teambuilder/data/teambuilder.models';
import { TeambuilderService } from '@pdz/features/teambuilder/data/teambuilder.service';
import {
  abilityIn,
  type MegaState,
  megaStateOf,
} from '@pdz/features/teambuilder/state/formes';
import {
  createSet,
  getStatSystem,
  type PokemonSet,
  points,
  setNature,
  setStats,
  type Stat,
  toID,
} from '@pdz/sets';
import { firstValueFrom } from 'rxjs';

export type Side = 0 | 1;
export type Weather = 'None' | 'Sun' | 'Rain' | 'Sand' | 'Snow';

export interface Member {
  readonly id: string;
  readonly side: Side;
  readonly name: string;
  readonly pokemon: SummaryPokemon;
  readonly learnset: readonly LearnsetMove[];
  readonly items: readonly TeambuilderItem[];
  readonly stone?: string;
}

export interface Build {
  readonly key: string;
  readonly member: Member;
  readonly index: number;
  readonly set: PokemonSet;
  readonly forme: Forme;
  readonly mega: MegaState | null;
  readonly on: boolean;
  readonly label: string;
  readonly about: string;
}

interface Opening {
  readonly set: PokemonSet | null;
  readonly tera: boolean;
  readonly evolved: boolean;
}

export interface Pass {
  readonly set: PokemonSet;
  readonly label: string;
}

const NONE = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
const MATCHUP_FILE = '/assets/demo/analysis/week-5-4.json';
const RULESET = 'ZA NatDex';
const DRAFTED_AS_MEGA = 'excadrill';
const MOVES_ON_A_SET = 4;
const COMMON_SPREADS: Record<string, Partial<PokemonSet>> = {
  '252': { evs: { ...NONE, spe: 252 } },
  '252+': { evs: { ...NONE, spe: 252 }, nature: 'Jolly' },
  '0': {},
  '0- 0ivs': { nature: 'Brave', ivs: NONE },
};
const COMMON_CHANGES: Record<string, number> = {
  '-1': 2 / 3,
  '+1': 1.5,
  '+2': 2,
  Paralysis: 0.5,
};
const SPEED_ABILITIES: Record<string, Weather> = {
  sandrush: 'Sand',
  swiftswim: 'Rain',
  chlorophyll: 'Sun',
  slushrush: 'Snow',
};

export const SYSTEM = getStatSystem('evs');

@Injectable()
export class PrepLabStore {
  private readonly http = inject(HttpClient);
  private readonly service = inject(TeambuilderService);

  readonly members = signal<readonly Member[]>([]);
  readonly teamNames = signal<readonly [string, string]>(['', '']);
  readonly error = signal<string | null>(null);
  readonly ready = signal(false);
  private readonly data = signal<CalcData | null>(null);
  private readonly guesses = signal<ReadonlyMap<string, PokemonSet>>(new Map());
  private readonly sets = signal<ReadonlyMap<string, readonly PokemonSet[]>>(
    new Map(),
  );
  private readonly chosen = signal<ReadonlyMap<string, number>>(new Map());
  private readonly terastallized = signal<
    readonly [string | null, string | null]
  >([null, null]);
  private readonly unevolved = signal<ReadonlySet<string>>(new Set());

  readonly picked = signal<readonly [string | null, string | null]>([
    null,
    null,
  ]);
  readonly weather = signal<Weather>('None');
  readonly tailwind = signal<readonly [boolean, boolean]>([false, false]);
  readonly trickRoom = signal(false);
  readonly speedchart = signal<SpeedChart | null>(null);
  private readonly openings = signal<ReadonlyMap<string, Opening>>(new Map());

  readonly teams = computed(
    () =>
      [0, 1].map((side) =>
        this.members().filter((member) => member.side === side),
      ) as [Member[], Member[]],
  );
  readonly picks = computed(
    () =>
      this.picked().map((id, side) => {
        const team = this.teams()[side as Side];
        return team.find((member) => member.id === id) ?? null;
      }) as [Member | null, Member | null],
  );

  private readonly calc = computed(() => {
    const data = this.data();
    if (!data) return null;
    const calc = new DamageCalc(data, false);
    const weather = this.weather();
    if (weather !== 'None')
      Object.assign(calc, {
        field: new Field({ gameType: 'Singles', weather }),
      });
    return calc;
  });

  private readonly builds = computed(() => {
    const items = this.data()?.items ?? {};
    return new Map(
      this.members().map((member) => {
        const sets = this.sets().get(member.id) ?? [this.guessOf(member.id)];
        const chosen = this.chosen().get(member.id) ?? 0;
        return [
          member.id,
          sets.map((set, index): Build => ({
            key: `${member.id}:${index}`,
            member,
            index,
            set,
            forme: this.formeOf(member, set, this.isEvolved(member)),
            mega: megaStateOf(this.data(), set),
            on: index === chosen,
            label: `Set ${index + 1}`,
            about: [
              items[set.item ?? '']?.name ?? 'No Item',
              setNature(set)?.name,
              set.teraType && `Tera ${set.teraType}`,
            ]
              .filter(Boolean)
              .join(', '),
          })),
        ] as const;
      }),
    );
  });
  private readonly fighters = computed(
    () =>
      new Map(
        [...this.builds().values()]
          .flat()
          .map(({ key, member, forme, set }) => [
            key,
            this.fighterOf(forme, set, this.isTera(member)),
          ]),
      ),
  );
  private readonly openedFighters = computed(
    () =>
      new Map(
        this.members().flatMap((member) => {
          const opening = this.openings().get(member.id);
          if (!opening) return [];
          const set = opening.set ?? this.guessOf(member.id);
          const forme = this.formeOf(member, set, opening.evolved);
          return [
            [member.id, this.fighterOf(forme, set, opening.tera)] as const,
          ];
        }),
      ),
  );

  async load(): Promise<void> {
    this.error.set(null);
    try {
      const matchup = await firstValueFrom(
        this.http.get<MatchupData>(MATCHUP_FILE),
      );
      const everyone = matchup.summary.flatMap((team, side) =>
        team.team.map((pokemon) => ({ pokemon, side: side as Side })),
      );
      const [data, members] = await Promise.all([
        firstValueFrom(this.service.getCalcData(RULESET)),
        Promise.all(
          everyone.map(async ({ pokemon, side }): Promise<Member> => {
            const id =
              pokemon.id === DRAFTED_AS_MEGA ? `${pokemon.id}mega` : pokemon.id;
            const [species, learnset] = await Promise.all([
              firstValueFrom(this.service.getSpecies(id, RULESET)),
              firstValueFrom(
                this.service.getLearnset({
                  id,
                  ruleset: RULESET,
                  types: pokemon.types,
                }),
              ),
            ]);
            const { name, types, abilities, baseStats } = species;
            return {
              id,
              side,
              name,
              pokemon: {
                ...pokemon,
                id,
                name,
                types,
                abilities,
                baseStats,
              } as SummaryPokemon,
              learnset,
              items: [...species.items].sort(
                (a, b) =>
                  Number(b.tags.includes('Mega')) -
                  Number(a.tags.includes('Mega')),
              ),
              stone: species.item && toID(species.item),
            };
          }),
        ),
      ]);
      this.data.set(data);
      this.speedchart.set(matchup.speedchart);
      this.members.set(members);
      this.teamNames.set([
        `${matchup.summary[0]!.teamName}`,
        `${matchup.summary[1]!.teamName}`,
      ]);
      this.guess(data);
      this.ready.set(true);
    } catch (error) {
      this.error.set(
        apiErrorMessage(error, 'Could not load the demo matchup.'),
      );
    }
  }

  private guessOf(id: string): PokemonSet {
    return this.guesses().get(id) ?? createSet({ id });
  }

  private formeOf(member: Member, set: PokemonSet, evolved: boolean): Forme {
    const state = megaStateOf(this.data(), set);
    if (!state) return member.pokemon;
    return evolved && state.ready ? state.mega : state.base;
  }

  isEvolved({ id }: Member): boolean {
    return !this.unevolved().has(id);
  }

  evolve({ id }: Member, on: boolean): void {
    this.unevolved.update((all) => {
      const next = new Set(all);
      if (on) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  itemName(id: string | null): string {
    return this.data()?.items[id ?? '']?.name ?? '';
  }

  nameOf(member: Member): string {
    return this.active(member).forme.name;
  }

  buildsOf(member: Member): readonly Build[] {
    return this.builds().get(member.id)!;
  }

  active(member: Member): Build {
    return this.buildsOf(member).find(({ on }) => on)!;
  }

  setOf(member: Member): PokemonSet {
    return this.active(member).set;
  }

  open(ids: readonly [string | null, string | null]): void {
    const before = this.openings();
    this.openings.set(
      new Map(
        ids
          .filter((id) => id !== null)
          .map((id) => [id, before.get(id) ?? this.openingOf(id)]),
      ),
    );
    this.picked.set(ids);
  }

  private openingOf(id: string): Opening {
    return {
      set: this.sets().get(id)?.[this.chosen().get(id) ?? 0] ?? null,
      tera: this.terastallized().includes(id),
      evolved: !this.unevolved().has(id),
    };
  }

  isEdited(member: Member): boolean {
    return this.setOf(member) !== this.guessOf(member.id);
  }

  update(member: Member, change: (set: PokemonSet) => PokemonSet): void {
    const { index } = this.active(member);
    this.store(
      member,
      this.setsOf(member).map((set, at) => (at === index ? change(set) : set)),
      index,
    );
  }

  reset(member: Member): void {
    this.update(member, () => this.guessOf(member.id));
  }

  choose(member: Member, index: number): void {
    if (this.active(member).index === index) return;
    this.store(member, this.setsOf(member), index);
    this.reopen(member);
  }

  addSet(member: Member): void {
    const sets = this.setsOf(member);
    this.store(member, [...sets, this.setOf(member)], sets.length);
    this.reopen(member);
  }

  insertSet(member: Member, index: number, set: PokemonSet): void {
    const sets = [...this.setsOf(member)];
    sets.splice(index, 0, set);
    this.store(member, sets, Math.min(index, sets.length - 1));
    this.reopen(member);
  }

  removeSet(member: Member, index: number): void {
    const sets = this.setsOf(member).filter((_, at) => at !== index);
    this.store(member, sets, Math.min(index, sets.length - 1));
    this.reopen(member);
  }

  spreadName({ set, forme }: Build): string {
    const id = spreadOf(set, forme.baseStats, SYSTEM);
    return SPREADS.find((spread) => spread.id === id)?.label ?? 'Custom Spread';
  }

  spreadTeam(side: Side, spread: SpreadId): () => void {
    return this.changeTeam(side, (all, member) => {
      all.set(
        member.id,
        this.buildsOf(member).map(({ set, forme }) => ({
          ...set,
          ...spreadFor(spread, forme.baseStats, SYSTEM),
        })),
      );
    });
  }

  resetTeam(side: Side): () => void {
    const team = this.teams()[side];
    const chosen = this.chosen();
    const undo = this.changeTeam(side, (all, { id }) => all.delete(id));
    this.chosen.set(
      new Map([...chosen].filter(([id]) => !team.some((m) => m.id === id))),
    );
    return () => {
      undo();
      this.chosen.update(
        (all) =>
          new Map([
            ...all,
            ...team.map(({ id }) => [id, chosen.get(id) ?? 0] as const),
          ]),
      );
    };
  }

  private changeTeam(
    side: Side,
    change: (all: Map<string, readonly PokemonSet[]>, member: Member) => void,
  ): () => void {
    const team = this.teams()[side];
    const before = this.sets();
    const next = new Map(before);
    for (const member of team) change(next, member);
    this.sets.set(next);
    return () =>
      this.sets.update((all) => {
        const restored = new Map(all);
        for (const { id } of team) {
          const sets = before.get(id);
          if (sets) restored.set(id, sets);
          else restored.delete(id);
        }
        return restored;
      });
  }

  private setsOf(member: Member): PokemonSet[] {
    return this.buildsOf(member).map(({ set }) => set);
  }

  private store(
    { id }: Member,
    sets: readonly PokemonSet[],
    chosen: number,
  ): void {
    this.sets.update((all) => new Map(all).set(id, sets));
    this.chosen.update((all) => new Map(all).set(id, chosen));
  }

  private reopen({ id }: Member): void {
    if (this.openings().has(id))
      this.openings.update((all) => new Map(all).set(id, this.openingOf(id)));
  }

  isTera({ id, side }: Member): boolean {
    return this.terastallized()[side] === id;
  }

  terastallize({ id, side }: Member, on: boolean): void {
    this.terastallized.update(([left, right]) => {
      const next = on ? id : null;
      return side === 0 ? [next, right] : [left, next];
    });
  }

  setTera(member: Member, type: string): void {
    const first = !this.setOf(member).teraType;
    this.update(member, (set) => ({ ...set, teraType: type || undefined }));
    if (first && type) this.terastallize(member, true);
    if (!type && this.isTera(member)) this.terastallize(member, false);
  }

  teraOf(build: Build): string | null {
    return this.fighter(build).tera ?? null;
  }

  private fighter({ key }: Build): Fighter {
    return this.fighters().get(key)!;
  }

  move(member: Member, id: string | null): LearnsetMove | undefined {
    return id ? member.learnset.find((move) => move.id === id) : undefined;
  }

  asUsed(member: Member, move: LearnsetMove): LearnsetMove {
    if (move.id !== 'terablast') return move;
    const { tera, stats } = this.fighter(this.active(member));
    if (!tera) return move;
    return {
      ...move,
      type: tera as LearnsetMove['type'],
      category: stats.atk > stats.spa ? 'Physical' : 'Special',
    };
  }

  hit(attacker: Member, defender: Member, move: LearnsetMove): Hit | null {
    return (
      this.calc()?.hit(
        this.fighter(this.active(attacker)),
        this.fighter(this.active(defender)),
        move,
      ) ?? null
    );
  }

  moveRows(member: Member, rival: Member | null) {
    return this.setOf(member).moves.map((id, slot) => {
      const move = this.move(member, id);
      const hit = move && rival && this.hit(member, rival, move);
      const min = Math.min(100, hit?.min ?? 0);
      const max = Math.min(100, hit?.max ?? 0);
      return {
        slot,
        id: id ?? '',
        move: move && this.asUsed(member, move),
        range: rangeText(hit),
        hit: hit ?? null,
        before: move && rival ? this.hitBefore(member, rival, move) : null,
        ko: hit
          ? hit.ko
          : move && move.category !== 'Status'
            ? 'No damage'
            : '',
        parts: [{ value: min }, { value: max - min, soft: true }],
      };
    });
  }

  private hitBefore(
    attacker: Member,
    defender: Member,
    move: LearnsetMove,
  ): Hit | null {
    return (
      this.calc()?.hit(
        this.fighterBefore(this.active(attacker)),
        this.fighterBefore(this.active(defender)),
        move,
      ) ?? null
    );
  }

  private fighterBefore(build: Build): Fighter {
    const opened = build.on && this.openedFighters().get(build.member.id);
    return opened || this.fighter(build);
  }

  private setBefore({ on, member, set }: Build): PokemonSet {
    const opening = on && this.openings().get(member.id);
    return opening ? (opening.set ?? this.guessOf(member.id)) : set;
  }

  hardest(attacker: Build, defender: Build): Hit | null {
    return this.best(
      attacker.member,
      attacker.set,
      this.fighter(attacker),
      this.fighter(defender),
    );
  }

  hardestBefore(attacker: Build, defender: Build): Hit | null {
    return this.best(
      attacker.member,
      this.setBefore(attacker),
      this.fighterBefore(attacker),
      this.fighterBefore(defender),
    );
  }

  private best(
    member: Member,
    set: PokemonSet,
    attacker: Fighter,
    defender: Fighter,
  ): Hit | null {
    const moves = set.moves.flatMap((id) => this.move(member, id) ?? []);
    return this.calc()?.strongest(attacker, defender, moves)[0] ?? null;
  }

  koChangesFor(
    member: Member,
    rival: Member,
    stat: Stat,
    totals: readonly number[],
  ): MoveKoChanges[] {
    const calc = this.calc();
    if (!calc) return [];
    const me = this.fighter(this.active(member));
    const them = this.fighter(this.active(rival));
    const selves = new Map(
      totals.map((total) => [
        total,
        { ...me, stats: { ...me.stats, [stat]: total } },
      ]),
    );
    const find = (owner: Member, incoming: boolean) =>
      this.setOf(owner)
        .moves.flatMap((id) => this.move(owner, id) ?? [])
        .map((move) => ({
          move,
          incoming,
          changes: koChanges(totals, (total) => {
            const self = selves.get(total)!;
            const hit = incoming
              ? calc.hit(them, self, move)
              : calc.hit(self, them, move);
            return hit?.ko ?? null;
          }),
        }))
        .filter(({ changes }) => changes.length > 0);
    return [...find(member, false), ...find(rival, true)];
  }

  speedIn(build: Build): number {
    return this.speedWith(build.member, this.fighter(build));
  }

  speedBefore(build: Build): number {
    return this.speedWith(build.member, this.fighterBefore(build));
  }

  commonSpeeds({ member, forme, mega }: Build) {
    const drafted = mega?.base.id ?? member.id;
    const tiers =
      this.speedchart()?.teams[member.side]?.find(({ id }) => id === drafted)
        ?.tiers ?? [];
    if (!mega) return tiers;
    return tiers.flatMap(({ modifiers }) => {
      const [first = '', ...changes] = modifiers;
      const spread = COMMON_SPREADS[first];
      if (!spread || changes.some((change) => !COMMON_CHANGES[change]))
        return [];
      const set = createSet({ ...spread, id: forme.id });
      const speed = changes.reduce(
        (value, change) => Math.floor(value * COMMON_CHANGES[change]!),
        setStats(set, SYSTEM, forme.baseStats).spe,
      );
      return [{ speed, modifiers }];
    });
  }

  private speedWith(member: Member, fighter: Fighter): number {
    return Math.floor(speedOf(fighter) * this.boostOf(member, fighter));
  }

  private boostOf(
    member: Member,
    fighter = this.fighter(this.active(member)),
  ): number {
    const ability = fighter.ability ?? '';
    const weather =
      SPEED_ABILITIES[ability] === this.weather() && SPEED_ABILITIES[ability];
    return (weather ? 2 : 1) * (this.tailwind()[member.side] ? 2 : 1);
  }

  aim(member: Member, speed: number): Pass | null {
    const set = this.setOf(member);
    const base = this.active(member).forme.baseStats;
    const boost = this.boostOf(member);
    const next = this.trickRoom()
      ? paceSet(set, SYSTEM, base, speed / boost, 'underspeed')
      : paceSet(set, SYSTEM, base, (speed + 1) / boost - 0.001, 'outspeed');
    if (!next) return null;
    const spent = points(next, SYSTEM).spe;
    const nature = setNature(next);
    const mark =
      nature?.boost === nature?.drop
        ? ''
        : nature?.boost === 'spe'
          ? '+'
          : nature?.drop === 'spe'
            ? '−'
            : '';
    const ivs = next.ivs.spe < 31 ? `, ${next.ivs.spe} IVs` : '';
    const same =
      spent === points(set, SYSTEM).spe &&
      next.ivs.spe === set.ivs.spe &&
      nature?.name === setNature(set)?.name;
    return same ? null : { set: next, label: `${spent}${mark} EVs${ivs}` };
  }

  private fighterOf(forme: Forme, set: PokemonSet, tera = false): Fighter {
    return {
      tera: tera ? (set.teraType ?? null) : null,
      id: forme.id,
      level: set.level,
      stats: setStats(set, SYSTEM, forme.baseStats),
      types: forme.types,
      ability:
        abilityIn(forme.abilities, set.ability) ??
        toID(forme.abilities[0] ?? ''),
      item: set.item,
    };
  }

  private guess(data: CalcData): void {
    const calc = new DamageCalc(data, false);
    const built = this.members().map((member) => {
      const base = member.pokemon.baseStats;
      const held = { id: member.id, item: member.stone };
      const { abilities } = megaStateOf(data, held)?.base ?? member.pokemon;
      const set = createSet({
        ...held,
        ability: toID(abilities[0] ?? ''),
        ...spreadFor(defaultSpread(base), base, SYSTEM),
      });
      return { member, set, fighter: this.fighterOf(member.pokemon, set) };
    });
    this.guesses.set(
      new Map(
        built.map(({ member, set, fighter }) => {
          const foes = built.filter((foe) => foe.member.side !== member.side);
          const options = member.learnset.filter(isDependable).map((move) => ({
            id: move.id,
            damage: foes.map((foe) =>
              Math.min(100, calc.hit(fighter, foe.fighter, move)?.average ?? 0),
            ),
          }));
          return [
            member.id,
            { ...set, moves: bestTogether(options, foes.length) },
          ];
        }),
      ),
    );
  }
}

export function rangeText(hit: Hit | null | undefined): string {
  return hit?.max ? `${Math.round(hit.min)}–${Math.round(hit.max)}%` : '';
}

function bestTogether(
  options: readonly { id: string; damage: number[] }[],
  foes: number,
): string[] {
  const chosen: string[] = [];
  let best: number[] = Array.from({ length: foes }, () => 0);
  while (chosen.length < MOVES_ON_A_SET) {
    let top: { id: string; damage: number[] } | null = null;
    let gain = 0;
    for (const option of options) {
      if (chosen.includes(option.id)) continue;
      const added = option.damage.reduce(
        (sum, damage, foe) => sum + Math.max(0, damage - best[foe]!),
        0,
      );
      if (added > gain) {
        gain = added;
        top = option;
      }
    }
    if (!top) break;
    const { id, damage } = top;
    chosen.push(id);
    best = best.map((value, foe) => Math.max(value, damage[foe]!));
  }
  return chosen;
}
