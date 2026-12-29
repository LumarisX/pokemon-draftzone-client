import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import type {
  MatchupData,
  SummaryPokemon,
} from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import {
  createSet,
  exportTeam,
  importTeam,
  type PokemonSet,
  setNature,
  setStats,
  type Stat,
  STAT_IDS,
  type StatsTable,
  toID,
  withPoints,
} from '@pdz/sets';
import { of, Subscription, switchMap } from 'rxjs';
import {
  DamageCalc,
  type Fighter,
  type Hit,
  isDependable,
  speedOf,
} from '../calc/damage';
import { type KoChange, koChanges } from '../calc/ko-changes';
import {
  defaultSpread,
  type SpreadId,
  spreadFor,
  spreadOf,
} from '@pdz/shared/widgets/set-editor/spreads';
import type {
  Forme,
  LearnsetMove,
  TeamContext,
} from '../data/teambuilder.models';
import { TeambuilderService } from '../data/teambuilder.service';
import { abilityIn, megaStateOf } from './formes';
import { MAX_FOES, TeamStore } from './team-store';

export interface FoeSpecies {
  readonly id: string;
  readonly learnsetId: string;
  readonly name: string;
  readonly shiny?: boolean;
  readonly types: readonly string[];
  readonly abilities: readonly string[];
  readonly baseStats: StatsTable;
}

export interface FoeRow {
  readonly index: number;
  readonly set: PokemonSet;
  readonly species: FoeSpecies | null;
  readonly name: string;
  readonly deal: Hit | null;
  readonly take: Hit | null;
  readonly speed: number;
  readonly foeSpeed: number | null;
}

export interface MoveKoChanges {
  readonly move: LearnsetMove;
  readonly incoming: boolean;
  readonly changes: readonly KoChange[];
}

export interface SetVariant {
  readonly index: number;
  readonly label: string;
  readonly active: boolean;
  readonly item: string;
  readonly nature: string;
  readonly tally: {
    readonly outspeeds: number;
    readonly kills: number;
    readonly survives: number;
  } | null;
}

const EDIT_PAUSE_MS = 1500;
const HITS_SHOWN = 6;
const KO_HITS_SHOWN = 3;

@Injectable()
export class MatchupStore {
  readonly team = inject(TeamStore);
  private readonly service = inject(TeambuilderService);
  private readonly toasts = inject(ToastService);

  private requests = new Subscription();
  private lastEdit = 0;
  private lastSet: PokemonSet | null = null;
  private lastIndex = 0;
  private opening: { context: TeamContext; data: MatchupData } | null = null;

  readonly matchup = signal<MatchupData | null>(null);
  readonly error = signal<string | null>(null);
  private readonly loaded = signal(false);
  readonly learnsets = signal<ReadonlyMap<string, readonly LearnsetMove[]>>(
    new Map(),
  );
  readonly calcFailed = signal(false);
  private readonly calc = computed(() => {
    const data = this.team.calcData();
    return data
      ? new DamageCalc(data, this.matchup()?.details.doubles ?? false)
      : null;
  });
  readonly failed = signal<ReadonlySet<string>>(new Set());
  readonly target = signal<number | null>(null);
  readonly terastallized = signal(false);
  readonly baseline = signal<PokemonSet | null>(null);

  readonly roster = computed(() => this.matchup()?.summary[0]?.team ?? []);
  readonly opponentName = computed(
    () => `${this.matchup()?.summary[1]?.teamName ?? 'Opponent'}`,
  );

  private readonly draftedFoes = computed<readonly FoeSpecies[]>(() =>
    (this.matchup()?.summary[1]?.team ?? []).flatMap((pokemon) => [
      { ...pickSpecies(pokemon), learnsetId: pokemon.id },
      ...(pokemon.draftFormes ?? []).flatMap((forme) =>
        forme.baseStats && forme.id !== pokemon.id
          ? [
              {
                id: forme.id,
                learnsetId: pokemon.id,
                name: forme.name,
                shiny: pokemon.shiny,
                types: forme.types ?? pokemon.types,
                abilities: forme.abilities ?? pokemon.abilities,
                baseStats: forme.baseStats,
              },
            ]
          : [],
      ),
    ]),
  );
  readonly foeSpecies = computed<readonly FoeSpecies[]>(() => {
    const drafted = this.draftedFoes();
    const known = new Set(drafted.map(({ id }) => id));
    return drafted.flatMap((species) => {
      const base = megaStateOf(this.team.calcData(), { id: species.id })?.base;
      if (!base || known.has(base.id)) return [species];
      known.add(base.id);
      return [species, { ...species, ...base }];
    });
  });
  private readonly foeSpeciesById = computed(
    () => new Map(this.foeSpecies().map((species) => [species.id, species])),
  );
  private readonly defaultFoes = computed(() =>
    this.foeSpecies()
      .filter((species) => species.id === species.learnsetId)
      .map((species) => this.defaultFoe(species)),
  );
  readonly foeSets = computed(() => this.team.foes() ?? this.defaultFoes());
  readonly foesFull = computed(() => this.foeSets().length >= MAX_FOES);

  readonly targetRow = computed(() => {
    const target = this.target();
    return target === null ? null : (this.rows()[target] ?? null);
  });

  readonly items = computed(
    () => this.team.species().values().next().value?.items ?? [],
  );

  private readonly buildable = computed(() => [
    ...new Set([
      ...this.roster().map((pokemon) => pokemon.id),
      ...this.team.sets().map((set) => set.id),
    ]),
  ]);

  readonly ready = computed(() => {
    if (!this.loaded() || !(this.calc() || this.calcFailed())) return false;
    const failed = this.failed();
    const known = this.team.species();
    const learnsets = this.learnsets();
    return (
      this.buildable().every(
        (id) => failed.has(id) || (known.has(id) && learnsets.has(id)),
      ) &&
      this.foeSpecies().every(
        ({ learnsetId }) => failed.has(learnsetId) || learnsets.has(learnsetId),
      )
    );
  });

  readonly rows = computed(() => this.rowsFor(this.team.activeSet()));
  readonly previousRows = computed(() => {
    const set = this.baseline();
    return set ? this.rowsFor(set) : null;
  });

  readonly deals = computed(() => this.dealsOf(this.team.activeSet()));
  readonly previousDeals = computed(() => {
    const set = this.baseline();
    return set ? this.dealsOf(set) : null;
  });
  readonly takes = computed(() =>
    this.takesOf(this.team.activeSet()).slice(0, HITS_SHOWN),
  );
  readonly previousTakes = computed(() => {
    const set = this.baseline();
    return set ? this.takesOf(set) : null;
  });

  readonly variants = computed<readonly SetVariant[]>(() => {
    const active = this.team.activeSet();
    const names = this.team.names();
    const variants = this.team
      .sets()
      .map((set, index) => ({ set, index }))
      .filter(({ set }) => set.id === active?.id);
    return variants.map(({ set, index }, at) => ({
      index,
      label: `Set ${at + 1}`,
      active: set === active,
      item: set.item ? names.item(set.item) : 'No item',
      nature: setNature(set)?.name ?? '',
      tally: variants.length > 1 ? tallyOf(this.rowsFor(set)) : null,
    }));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.requests.unsubscribe());
    effect(() => {
      const set = this.team.activeSet();
      const index = this.team.activeIndex();
      untracked(() => this.trackEdit(set, index));
    });
  }

  async open(context: TeamContext, data: MatchupData): Promise<void> {
    const opening = { context, data };
    this.opening = opening;
    this.requests.unsubscribe();
    this.requests = new Subscription();
    this.loaded.set(false);
    this.error.set(null);
    this.baseline.set(null);
    this.target.set(null);
    this.failed.set(new Set());
    this.learnsets.set(new Map());
    this.team.calcData.set(null);
    this.calcFailed.set(false);
    this.team.species.set(new Map());
    this.matchup.set(data);
    try {
      await this.team.load(context, data.details.ruleset, data.details.level);
    } catch (error) {
      if (this.opening === opening) {
        this.error.set(apiErrorMessage(error, 'Could not load your sets.'));
      }
      return;
    }
    if (this.opening !== opening) return;
    this.loaded.set(true);
    this.fetchMissing();
  }

  reopen(): void {
    if (this.opening) void this.open(this.opening.context, this.opening.data);
  }

  fetchMissing(): void {
    const ruleset = this.team.ruleset();
    this.failed.set(new Set());
    this.fetchCalcData(ruleset);

    for (const id of this.buildable()) {
      const known = this.team.species().get(id);
      if (known && this.learnsets().has(id)) continue;
      this.requests.add(
        (known ? of(known) : this.service.getSpecies(id, ruleset))
          .pipe(
            switchMap((data) => {
              this.team.rememberSpecies(data);
              return this.service.getLearnset({
                id,
                ruleset,
                types: data.types,
              });
            }),
          )
          .subscribe({
            next: (moves) => this.rememberLearnset(id, moves),
            error: () => this.markFailed(id),
          }),
      );
    }

    const mine = new Set(this.buildable());
    for (const species of this.foeSpecies()) {
      const id = species.learnsetId;
      if (species.id !== id || mine.has(id) || this.learnsets().has(id)) {
        continue;
      }
      this.requests.add(
        this.service
          .getLearnset({ id, ruleset, types: species.types })
          .subscribe({
            next: (moves) => this.rememberLearnset(id, moves),
            error: () => this.markFailed(id),
          }),
      );
    }
  }

  private fetchCalcData(ruleset: string): void {
    if (this.team.calcData()) return;
    this.calcFailed.set(false);
    this.requests.add(
      this.service.getCalcData(ruleset).subscribe({
        next: (data) => this.team.calcData.set(data),
        error: () => this.calcFailed.set(true),
      }),
    );
  }

  private rememberLearnset(id: string, moves: LearnsetMove[]): void {
    this.learnsets.update((all) => new Map(all).set(id, moves));
    this.team.rememberMoveNames(moves);
  }

  private markFailed(id: string): void {
    this.failed.update((ids) => new Set(ids).add(id));
  }

  private trackEdit(set: PokemonSet | null, index: number): void {
    const previous = this.lastSet;
    const switched = index !== this.lastIndex;
    this.lastSet = set;
    this.lastIndex = index;
    if (!set || !previous || set.id !== previous.id) {
      this.baseline.set(null);
      this.lastEdit = 0;
      return;
    }
    if (set === previous) return;
    if (switched) {
      this.baseline.set(previous);
      this.lastEdit = 0;
      return;
    }
    const now = Date.now();
    if (now - this.lastEdit > EDIT_PAUSE_MS) this.baseline.set(previous);
    this.lastEdit = now;
  }

  pokemon(id: string): SummaryPokemon | undefined {
    return this.roster().find((pokemon) => pokemon.id === id);
  }

  edit(id: string): void {
    const index = this.team.usedIndex(id);
    if (index !== undefined) {
      this.team.choose(index);
      return;
    }
    if (!this.hasRoom()) return;
    const pokemon = this.pokemon(id);
    this.team.choose(
      this.team.addSet(id, {
        nickname: pokemon?.nickname,
        shiny: pokemon?.shiny ?? false,
      }),
    );
  }

  duplicate(): void {
    const set = this.team.activeSet();
    if (!set || !this.hasRoom()) return;
    this.team.choose(this.team.addSet(set.id, set));
  }

  private hasRoom(): boolean {
    if (!this.team.isFull()) return true;
    this.toasts.error('This team is full. Clear a set first.');
    return false;
  }

  remove(index: number): void {
    const set = this.team.sets()[index];
    if (!set) return;
    const name = this.team.displayName(set);
    this.team.removeSet(index);
    this.toasts.info(`Cleared ${name}'s set.`, {
      action: {
        label: 'Undo',
        run: () => {
          if (this.hasRoom()) this.team.insertSet(index, set);
        },
      },
    });
  }

  exportText(): string {
    return exportTeam(
      [...this.team.usedSets()],
      this.team.statRules(),
      this.team.names(),
    );
  }

  importText(text: string): string[] {
    const system = this.team.statRules();
    const missing: string[] = [];
    for (const options of importTeam(text)) {
      const id = this.rosterId(options);
      if (!id) {
        missing.push(options.id);
        continue;
      }
      let set = createSet({ ...options, id, level: this.team.level() });
      if (system.field === 'sps') {
        for (const stat of STAT_IDS) {
          set = withPoints(set, system, stat, system.fromEv(set.evs[stat]));
        }
      }
      if (!this.importSet(set)) break;
    }
    return missing;
  }

  private rosterId({
    id,
    item,
  }: Pick<PokemonSet, 'id' | 'item'>): string | undefined {
    if (this.pokemon(id)) return id;
    const drafted = this.roster()
      .map((pokemon) => ({
        id: pokemon.id,
        state: megaStateOf(this.team.calcData(), { id: pokemon.id, item }),
      }))
      .filter(({ state }) => state?.base.id === id);
    return (drafted.find(({ state }) => state?.ready) ?? drafted[0])?.id;
  }

  private importSet(set: PokemonSet): boolean {
    const text = JSON.stringify(set);
    const sets = this.team.sets();
    const same = sets.findIndex((other) => JSON.stringify(other) === text);
    const blank = sets.findIndex(
      (other) => other.id === set.id && other.moves.every((move) => !move),
    );
    if (same >= 0) {
      this.team.choose(same);
    } else if (blank >= 0) {
      this.team.updateAt(blank, () => set);
      this.team.choose(blank);
    } else {
      if (!this.hasRoom()) return false;
      this.team.choose(this.team.addSet(set.id, set));
    }
    return true;
  }

  speciesOf(set: PokemonSet): FoeSpecies | null {
    const forme = this.team.formeOf(set, true);
    const known = this.foeSpeciesById();
    const species = known.get(set.id);
    if (!species) return null;
    if (!forme || forme.id !== this.team.megaOf(set)?.base.id) return species;
    return known.get(forme.id) ?? { ...species, ...forme };
  }

  otherFoe(set: PokemonSet): PokemonSet | null {
    const state = this.team.megaOf(set);
    if (!state?.ready) return null;
    const id = set.id === state.mega.id ? state.base.id : state.mega.id;
    return this.foeSpeciesById().has(id) ? { ...set, id } : null;
  }

  private defaultFoe(species: FoeSpecies): PokemonSet {
    return createSet({
      id: species.id,
      level: this.team.level(),
      shiny: species.shiny ?? false,
      item: this.team.calcData()?.species[species.id]?.requiredItem,
      ability: toID(species.abilities[0] ?? ''),
      ...spreadFor(
        defaultSpread(species.baseStats),
        species.baseStats,
        this.team.statRules(),
      ),
    });
  }

  toggleTarget(index: number): void {
    this.target.set(this.target() === index ? null : index);
  }

  targetSpecies(id: string): void {
    const index = this.foeSets().findIndex(
      (set) => set.id === id || this.speciesOf(set)?.learnsetId === id,
    );
    if (index >= 0) this.target.set(index);
    else this.toasts.info(`${getNameByPid(id)} is not in your opponent sets.`);
  }

  resume(id: string | null, foe: number | null): void {
    const index = id === null ? undefined : this.team.usedIndex(id);
    if (index !== undefined) this.team.choose(index);
    if (foe !== null && this.foeSets()[foe]) this.target.set(foe);
  }

  addFoe(id: string): void {
    const species = this.foeSpeciesById().get(id);
    if (!species || this.foesFull()) return;
    const next = [...this.foeSets(), this.defaultFoe(species)];
    this.team.setFoes(next);
    this.target.set(next.length - 1);
  }

  updateFoe(index: number, update: (set: PokemonSet) => PokemonSet): void {
    this.team.setFoes(
      this.foeSets().map((set, at) => (at === index ? update(set) : set)),
    );
  }

  removeFoe(index: number): void {
    const before = this.foeSets();
    const removed = before[index];
    if (!removed) return;
    this.team.setFoes(before.filter((_, at) => at !== index));
    this.target.set(null);
    this.toasts.info(`Removed ${this.foeName(removed)}.`, {
      action: {
        label: 'Undo',
        run: () => {
          const next = [...this.foeSets()];
          next.splice(index, 0, removed);
          this.team.setFoes(next);
          this.target.set(null);
        },
      },
    });
  }

  spreadFoes(spread: SpreadId): void {
    const system = this.team.statRules();
    this.changeAllFoes(
      this.foeSets().map((set) => {
        const species = this.speciesOf(set);
        return species
          ? { ...set, ...spreadFor(spread, species.baseStats, system) }
          : set;
      }),
    );
  }

  resetFoes(): void {
    this.changeAllFoes(this.defaultFoes());
    this.target.set(null);
  }

  private changeAllFoes(next: readonly PokemonSet[]): void {
    const before = this.foeSets();
    this.team.setFoes(next);
    this.toasts.info('Changed every opponent set.', {
      action: {
        label: 'Undo',
        run: () => {
          this.team.setFoes(before);
          this.target.set(null);
        },
      },
    });
  }

  foeSpread(set: PokemonSet): SpreadId | null {
    const system = this.team.statRules();
    for (const forme of [set, this.otherFoe(set)]) {
      const base = forme && this.speciesOf(forme)?.baseStats;
      const spread = base && spreadOf(set, base, system);
      if (spread) return spread;
    }
    return null;
  }

  foeName(set: PokemonSet): string {
    return this.speciesOf(set)?.name || getNameByPid(set.id) || set.id;
  }

  foeFighter(set: PokemonSet): Fighter | null {
    const species = this.speciesOf(set);
    if (!species) return null;
    return {
      id: species.id,
      gender: set.gender,
      level: set.level,
      stats: setStats(set, this.team.statRules(), species.baseStats),
      types: species.types,
      ability: abilityIn(species.abilities, set.ability),
      item: set.item ? toID(set.item) : undefined,
      tera: set.teraType || null,
    };
  }

  formeOf(set: PokemonSet, evolved = this.team.evolved()): Forme | null {
    const known = this.pokemon(set.id) ?? this.team.species().get(set.id);
    return known ? (this.team.formeOf(set, evolved) ?? known) : null;
  }

  fighter(set: PokemonSet, evolved = this.team.evolved()): Fighter | null {
    const base = this.formeOf(set, evolved);
    if (!base) return null;
    return {
      id: base.id,
      gender: set.gender,
      level: set.level,
      stats: setStats(set, this.team.statRules(), base.baseStats),
      types: base.types,
      ability: abilityIn(base.abilities, set.ability),
      item: set.item ? toID(set.item) : undefined,
      tera: this.terastallized() ? (set.teraType ?? null) : null,
    };
  }

  typesOf(set: PokemonSet): readonly string[] {
    return this.formeOf(set)?.types ?? [];
  }

  baseStatsOf(set: PokemonSet): StatsTable | undefined {
    return this.formeOf(set)?.baseStats;
  }

  movesOf(set: PokemonSet, learnsetId = set.id): LearnsetMove[] {
    const learnset = this.learnsets().get(learnsetId) ?? [];
    return set.moves
      .map((id) =>
        id ? learnset.find((move) => move.id === toID(id)) : undefined,
      )
      .filter((move): move is LearnsetMove => move !== undefined);
  }

  private foeMoves(set: PokemonSet, species: FoeSpecies): LearnsetMove[] {
    return set.moves.some((move) => move !== null)
      ? this.movesOf(set, species.learnsetId)
      : (this.learnsets().get(species.learnsetId) ?? []).filter(isDependable);
  }

  private readonly rowCache = computed(() => {
    this.calc();
    this.foeSets();
    this.foeSpecies();
    this.learnsets();
    this.terastallized();
    this.team.evolved();
    this.roster();
    this.team.species();
    this.team.statRules();
    return new WeakMap<PokemonSet, readonly FoeRow[]>();
  });

  private rowsFor(set: PokemonSet | null): readonly FoeRow[] {
    const cache = this.rowCache();
    const known = set && cache.get(set);
    if (known) return known;
    const rows = this.buildRows(set);
    if (set) cache.set(set, rows);
    return rows;
  }

  private buildRows(set: PokemonSet | null): readonly FoeRow[] {
    const calc = this.calc();
    const me = set ? this.fighter(set) : null;
    const moves = set ? this.movesOf(set) : [];
    return this.foeSets().map((foe, index) => {
      const species = this.speciesOf(foe);
      const them = this.foeFighter(foe);
      return {
        index,
        set: foe,
        species,
        name: this.foeName(foe),
        deal:
          calc && me && them
            ? (calc.strongest(me, them, moves)[0] ?? null)
            : null,
        take:
          calc && me && them && species
            ? (calc.strongest(them, me, this.foeMoves(foe, species))[0] ?? null)
            : null,
        speed: me ? speedOf(me) : 0,
        foeSpeed: them ? speedOf(them) : null,
      };
    });
  }

  private targetFighter(): Fighter | null {
    const target = this.target();
    const foe = target === null ? undefined : this.foeSets()[target];
    return foe ? this.foeFighter(foe) : null;
  }

  dealTo(
    set: PokemonSet,
    moves: readonly LearnsetMove[],
  ): ReadonlyMap<string, Hit> {
    const calc = this.calc();
    const them = this.targetFighter();
    const me = them && this.fighter(set);
    return new Map(
      calc && me && them
        ? calc.strongest(me, them, moves).map((hit) => [hit.move.id, hit])
        : [],
    );
  }

  koChangesFor(stat: Stat, totals: readonly number[]): MoveKoChanges[] {
    const set = this.team.activeSet();
    const calc = this.calc();
    const them = this.targetFighter();
    const me = set && them && this.fighter(set);
    if (!calc || !me || !them) return [];
    const mine = totals.map((total) => ({
      ...me,
      stats: { ...me.stats, [stat]: total },
    }));
    const byTotal = new Map(mine.map((self) => [self.stats[stat], self]));
    const find = (move: LearnsetMove, incoming: boolean) => ({
      move,
      incoming,
      changes: koChanges(totals, (total) => {
        const self = byTotal.get(total)!;
        const hit = incoming
          ? calc.hit(them, self, move)
          : calc.hit(self, them, move);
        return hit?.ko ?? null;
      }),
    });
    const changing = ({ changes }: MoveKoChanges) => changes.length > 0;
    return [
      ...this.movesOf(set)
        .map((move) => find(move, false))
        .filter(changing),
      ...this.hitsOn(mine[0] ?? null)
        .slice(0, HITS_SHOWN)
        .map(({ move }) => find(move, true))
        .filter(changing)
        .slice(0, KO_HITS_SHOWN),
    ];
  }

  private dealsOf(set: PokemonSet | null): ReadonlyMap<string, Hit> {
    return set ? this.dealTo(set, this.movesOf(set)) : new Map();
  }

  private takesOf(set: PokemonSet | null): Hit[] {
    return this.hitsOn(set ? this.fighter(set) : null);
  }

  private hitsOn(me: Fighter | null): Hit[] {
    const target = this.target();
    const foe = target === null ? undefined : this.foeSets()[target];
    const species = foe && this.speciesOf(foe);
    const them = foe && this.foeFighter(foe);
    const calc = this.calc();
    if (!calc || !me || !them || !species) return [];
    const chosen = foe.moves.some((move) => move !== null);
    const seen = new Set<string>();
    return calc
      .strongest(them, me, this.foeMoves(foe, species))
      .filter(
        (hit) =>
          chosen || (!seen.has(hit.move.type) && seen.add(hit.move.type)),
      );
  }
}

function tallyOf(rows: readonly FoeRow[]): SetVariant['tally'] {
  const count = (test: (row: FoeRow) => boolean) => rows.filter(test).length;
  return {
    outspeeds: count(
      (row) => row.foeSpeed !== null && row.speed > row.foeSpeed,
    ),
    kills: count((row) => row.deal?.kills === true),
    survives: count(
      (row) => row.foeSpeed !== null && (row.take?.max ?? 0) < 100,
    ),
  };
}

function pickSpecies(pokemon: SummaryPokemon): Omit<FoeSpecies, 'learnsetId'> {
  return {
    id: pokemon.id,
    name: pokemon.name,
    shiny: pokemon.shiny,
    types: pokemon.types,
    abilities: pokemon.abilities,
    baseStats: pokemon.baseStats,
  };
}
