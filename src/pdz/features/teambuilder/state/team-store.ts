import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  createSet,
  getStatSystem,
  hasMove,
  LegalityIssue,
  NameResolver,
  PokemonSet,
  maxStat,
  setNature,
  setStats,
  spentPoints,
  Stat,
  StatSystem,
  StatsTable,
  toID,
  validateSet,
  wastedEvs,
  withIv,
  withMove,
  withNature,
  withPoints,
} from '@pdz/sets';
import { parseDemoUrl } from '@pdz/core/demo/demo-league';
import { AuthService } from '@pdz/core/services/auth0.service';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { firstValueFrom } from 'rxjs';
import type {
  CalcData,
  Forme,
  SaveTeamPayload,
  SpeciesBuildData,
  Team,
  TeamContext,
} from '../data/teambuilder.models';
import { TeambuilderService } from '../data/teambuilder.service';
import { spreadForTotal } from '../calc/notches';
import { type MegaState, megaStateOf } from './formes';
import {
  clearLegacyTeams,
  forgetPending,
  legacySetToPokemonSet,
  pendingFor,
  readLegacyTeams,
  rememberPending,
  UnsavedTeams,
} from './team-cache';

export const MAX_FOES = 24;

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

const SAVE_DEBOUNCE_MS = 500;
const MAX_SETS = 48;

@Injectable()
export class TeamStore {
  private readonly service = inject(TeambuilderService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly unsaved = inject(UnsavedTeams);

  private readonly context = signal<TeamContext | null>(null);
  private readonly slug = signal<string | null>(null);
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saves = true;
  private writing: Promise<void> = Promise.resolve();
  private loadKey: string | null = null;
  private loading: Promise<void> | null = null;

  readonly ruleset = signal('');
  readonly level = signal(100);
  readonly statRules = signal<StatSystem>(getStatSystem(undefined));
  readonly sets = signal<readonly PokemonSet[]>([]);
  readonly foes = signal<readonly PokemonSet[] | null>(null);
  private readonly chosen = signal<readonly number[]>([]);
  readonly signedOut = signal(false);
  readonly activeIndex = signal(0);
  readonly status = signal<SyncStatus>('idle');
  readonly species = signal<ReadonlyMap<string, SpeciesBuildData>>(new Map());
  readonly calcData = signal<CalcData | null>(null);
  readonly evolved = signal(true);
  private readonly moveNames = signal<ReadonlyMap<string, string>>(new Map());

  readonly unsafe = computed(
    () => this.status() === 'error' && this.slug() === null,
  );

  readonly names = computed<NameResolver>(() => {
    const species = this.species();
    const moves = this.moveNames();
    const data = this.calcData();

    const abilities = new Map<string, string>();
    const items = new Map<string, string>();
    for (const data of species.values()) {
      for (const ability of data.abilities)
        abilities.set(toID(ability), ability);
      for (const item of data.items) items.set(item.id, item.name);
    }

    return {
      species: (id) => species.get(id)?.name || getNameByPid(id),
      ability: (id) => abilities.get(id) ?? data?.abilities[id] ?? id,
      item: (id) => items.get(id) ?? data?.items[id]?.name ?? id,
      move: (id) => moves.get(id) ?? id,
    };
  });

  readonly activeSet = computed<PokemonSet | null>(
    () => this.sets()[this.activeIndex()] ?? null,
  );

  readonly used = computed<readonly number[]>(() => {
    const sets = this.sets();
    const used = new Map(
      this.chosen().flatMap((index) => {
        const id = sets[index]?.id;
        return id ? [[id, index] as const] : [];
      }),
    );
    sets.forEach((set, index) => {
      if (!used.has(set.id)) used.set(set.id, index);
    });
    return [...used.values()].sort((a, b) => a - b);
  });
  readonly usedSets = computed(() =>
    this.used().map((index) => this.sets()[index]!),
  );

  displayName(set: PokemonSet): string {
    return (
      set.nickname || this.formeOf(set)?.name || this.names().species(set.id)
    );
  }

  megaOf(set: PokemonSet): MegaState | null {
    return megaStateOf(this.calcData(), set);
  }

  formeOf(set: PokemonSet, evolved = this.evolved()): Forme | null {
    const state = this.megaOf(set);
    if (!state) return null;
    const forme = evolved && state.ready ? state.mega : state.base;
    return forme.id === set.id ? null : forme;
  }

  buildOf(set: PokemonSet): SpeciesBuildData | null {
    const species = this.species().get(set.id);
    if (!species) return null;
    const forme = this.formeOf(set);
    return forme
      ? {
          ...species,
          abilities: [...forme.abilities],
          types: [...forme.types] as SpeciesBuildData['types'],
          baseStats: forme.baseStats,
        }
      : species;
  }

  readonly activeSpecies = computed<SpeciesBuildData | null>(() => {
    const set = this.activeSet();
    return set ? this.buildOf(set) : null;
  });

  readonly issues = computed<LegalityIssue[][]>(() => {
    const rules = this.statRules();
    return this.sets().map((set) => validateSet(set, rules));
  });

  readonly activeIssues = computed<LegalityIssue[]>(
    () => this.issues()[this.activeIndex()] ?? [],
  );

  readonly activeStats = computed<StatsTable | null>(() => {
    const set = this.activeSet();
    const species = this.activeSpecies();
    if (!set || !species) return null;
    return setStats(set, this.statRules(), species.baseStats);
  });

  readonly spent = computed(() => {
    const set = this.activeSet();
    return set ? spentPoints(set, this.statRules()) : 0;
  });

  readonly remaining = computed(() => this.statRules().total - this.spent());

  readonly wasted = computed(() => {
    const set = this.activeSet();
    return set ? wastedEvs(set, this.statRules()) : 0;
  });

  readonly isFull = computed(() => this.sets().length >= MAX_SETS);

  async load(
    context: TeamContext,
    ruleset: string,
    level: number,
  ): Promise<void> {
    const key = `${context.type}:${context.id}:${ruleset}:${level}`;
    if (this.loadKey === key) return this.loading ?? Promise.resolve();
    this.loadKey = key;
    this.loading = this.settle()
      .then(() => this.loadContext(context, ruleset, level))
      .catch((error: unknown) => {
        this.loadKey = null;
        throw error;
      });
    return this.loading;
  }

  private async loadContext(
    context: TeamContext,
    ruleset: string,
    level: number,
  ): Promise<void> {
    this.context.set(context);
    this.ruleset.set(ruleset);
    this.level.set(level);

    this.status.set('idle');

    const demo = parseDemoUrl(this.router.url) !== null;
    this.saves = !demo && (await firstValueFrom(this.auth.isAuthenticated$));
    this.signedOut.set(!demo && !this.saves);
    if (!this.saves) {
      this.startEmpty();
      const kept = this.unsaved.get(context.id);
      if (kept) {
        this.sets.set(kept.sets);
        this.foes.set(kept.foes);
        this.chosen.set(kept.chosen);
        this.activeIndex.set(this.used()[0] ?? 0);
      }
      return;
    }

    await this.migrateLegacy(ruleset, level);

    const teams = await firstValueFrom(
      this.service.listTeams(context.type, context.id),
    );
    const team = teams[0] ?? null;
    if (!team) {
      this.startEmpty();
      return;
    }

    this.adopt(team);
    const pending = pendingFor(team.slug);
    if (pending) {
      this.sets.set(pending.payload.sets.map((set) => createSet(set)));
      this.foes.set(
        pending.payload.opponentSets?.map((set) => createSet(set)) ??
          this.foes(),
      );
      this.chosen.set(pending.payload.chosenSets ?? []);
      this.activeIndex.set(this.used()[0] ?? 0);
      this.queueSave();
    }
  }

  private startEmpty(): void {
    this.slug.set(null);
    this.sets.set([]);
    this.foes.set(null);
    this.chosen.set([]);
    this.activeIndex.set(0);
  }

  addSet(id: string, options: Partial<PokemonSet> = {}): number {
    const species = this.species().get(id);
    const item = species?.item ? toID(species.item) : undefined;
    const [ability] =
      megaStateOf(this.calcData(), { id, item })?.base.abilities ??
      species?.abilities ??
      [];
    const set = createSet({
      id,
      level: this.level(),
      item,
      ability: ability ? toID(ability) : undefined,
      teraType: species?.teraType,
      ...options,
    });
    const next = [...this.sets(), set];
    this.sets.set(next);
    this.queueSave();
    return next.length - 1;
  }

  removeSet(index: number): void {
    const removed = this.sets()[index];
    if (!removed) return;
    const active = this.activeIndex();
    this.sets.set(this.sets().filter((_, i) => i !== index));
    this.chosen.set(
      this.chosen()
        .filter((i) => i !== index)
        .map((i) => (i > index ? i - 1 : i)),
    );
    if (active === index) {
      this.activeIndex.set(
        this.usedIndex(removed.id) ??
          this.used()[Math.min(index, this.used().length - 1)] ??
          0,
      );
    } else if (active > index) {
      this.activeIndex.set(active - 1);
    }
    this.queueSave();
  }

  insertSet(index: number, set: PokemonSet): void {
    const next = [...this.sets()];
    next.splice(index, 0, set);
    this.sets.set(next);
    this.chosen.set(this.chosen().map((i) => (i >= index ? i + 1 : i)));
    this.choose(index);
    this.queueSave();
  }

  usedIndex(id: string): number | undefined {
    return this.used().find((index) => this.sets()[index]?.id === id);
  }

  choose(index: number): void {
    const sets = this.sets();
    const id = sets[index]?.id;
    if (!id) return;
    const changed = this.usedIndex(id) !== index;
    this.chosen.set([
      ...this.chosen().filter((i) => sets[i] && sets[i].id !== id),
      index,
    ]);
    this.activeIndex.set(index);
    if (changed) this.queueSave();
  }

  setFoes(foes: readonly PokemonSet[]): void {
    this.foes.set(foes);
    this.queueSave();
  }

  hasSpecies(id: string): boolean {
    return this.sets().some((set) => set.id === id);
  }

  rememberSpecies(data: SpeciesBuildData): void {
    const next = new Map(this.species());
    next.set(data.id, data);
    this.species.set(next);
    this.statRules.set(getStatSystem(data.statSystem));
  }

  rememberMoveNames(moves: readonly { id: string; name: string }[]): void {
    if (moves.length === 0) return;
    const next = new Map(this.moveNames());
    let changed = false;
    for (const move of moves) {
      if (next.get(move.id) === move.name) continue;
      next.set(move.id, move.name);
      changed = true;
    }
    if (changed) this.moveNames.set(next);
  }

  updateAt(index: number, update: (set: PokemonSet) => PokemonSet): void {
    const current = this.sets()[index];
    if (!current) return;
    const next = [...this.sets()];
    next[index] = update(current);
    this.sets.set(next);
    this.queueSave();
  }

  updateActive(update: (set: PokemonSet) => PokemonSet): void {
    this.updateAt(this.activeIndex(), update);
  }

  statsFor(index: number): StatsTable | null {
    const set = this.sets()[index];
    const species = set && this.buildOf(set);
    if (!set || !species) return null;
    return setStats(set, this.statRules(), species.baseStats);
  }

  maxStatFor(index: number, stat: Stat): number | null {
    const set = this.sets()[index];
    const species = set && this.buildOf(set);
    if (!set || !species) return null;
    return maxStat(
      stat,
      species.baseStats[stat],
      set.level,
      this.statRules(),
      setNature(set),
    );
  }

  setTargetStatAt(index: number, stat: Stat, target: number): void {
    const set = this.sets()[index];
    const species = set && this.buildOf(set);
    if (!set || !species) return;
    const rules = this.statRules();
    this.updateAt(index, (current) => {
      const spread = spreadForTotal(
        {
          stat,
          base: species.baseStats[stat],
          iv: current.ivs[stat],
          level: current.level,
          nature: setNature(current),
          rules,
        },
        target,
      );
      if (!spread) return current;
      const next = withPoints(current, rules, stat, spread.points);
      return rules.usesIvs ? withIv(next, stat, spread.iv) : next;
    });
  }

  setNatureAt(index: number, boost: Stat, drop: Stat): void {
    this.updateAt(index, (set) => withNature(set, boost, drop));
  }

  setPoints(stat: Stat, value: number): void {
    this.updateActive((set) => withPoints(set, this.statRules(), stat, value));
  }

  setIv(stat: Stat, value: number): void {
    this.updateActive((set) => withIv(set, stat, value));
  }

  setNature(boost: Stat, drop: Stat): void {
    this.updateActive((set) => withNature(set, boost, drop));
  }

  setTargetStat(stat: Stat, target: number): void {
    this.setTargetStatAt(this.activeIndex(), stat, target);
  }

  toggleMove(slot: number, moveId: string | null): void {
    this.updateActive((set) => {
      if (moveId && hasMove(set, moveId)) {
        const existing = set.moves.findIndex(
          (move) => move !== null && toID(move) === toID(moveId),
        );
        return withMove(set, existing, null);
      }
      return withMove(set, slot, moveId);
    });
  }

  private adopt(team: Team): void {
    this.slug.set(team.slug);
    this.sets.set(team.sets.map((set) => createSet(set)));
    this.foes.set(team.opponentSets?.map((set) => createSet(set)) ?? null);
    this.chosen.set(team.chosenSets ?? []);
    this.activeIndex.set(this.used()[0] ?? 0);
  }

  private payload(): SaveTeamPayload {
    const foes = this.foes();
    return {
      context: this.context() ?? { type: 'standalone', id: '' },
      name: '',
      ruleset: this.ruleset(),
      level: this.level(),
      sets: [...this.sets()],
      ...(foes && { opponentSets: [...foes] }),
      chosenSets: [...this.used()],
    };
  }

  queueSave(): void {
    if (!this.saves) {
      const { id } = this.context() ?? { id: '' };
      this.unsaved.set(id, {
        sets: this.sets(),
        foes: this.foes(),
        chosen: this.used(),
      });
      return;
    }
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flush();
    }, SAVE_DEBOUNCE_MS);
  }

  settle(): Promise<void> {
    if (this.saveTimer === null) return this.writing;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    return this.flush();
  }

  flush(): Promise<void> {
    this.writing = this.writing.then(() => this.write());
    return this.writing;
  }

  private async write(): Promise<void> {
    if (!this.context() || !this.saves) return;
    const payload = this.payload();
    const slug = this.slug();
    this.status.set('saving');
    try {
      const team = slug
        ? await firstValueFrom(this.service.saveTeam(slug, payload))
        : await firstValueFrom(this.service.createTeam(payload));
      this.slug.set(team.slug);
      forgetPending(team.slug);
      this.status.set('saved');
    } catch {
      if (slug) rememberPending(slug, payload);
      this.status.set('error');
    }
  }

  private async migrateLegacy(ruleset: string, level: number): Promise<void> {
    const legacy = readLegacyTeams();
    if (legacy.length === 0) return;
    for (const team of legacy) {
      const sets = team.sets
        .map((set) => legacySetToPokemonSet(set, level))
        .filter((set): set is PokemonSet => set !== null);
      if (sets.length === 0) continue;
      try {
        await firstValueFrom(
          this.service.createTeam({
            context: team.context,
            name: '',
            ruleset,
            level,
            sets,
          }),
        );
      } catch {
        return;
      }
    }
    clearLegacyTeams();
  }
}
