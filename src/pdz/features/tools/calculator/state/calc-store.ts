import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DEFAULT_RULESET } from '@pdz/core/rulesets';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { safeStorage } from '@pdz/core/utils/storage';
import {
  exportSet,
  importSetInto,
  type NameResolver,
  type PokemonSet,
} from '@pdz/sets';
import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import {
  type CalcAnswer,
  type CalcField,
  type CalcMove,
  type CalcPokemon,
  type CalcSide,
  type CalcState,
  EMPTY_FIELD,
  EMPTY_SIDE,
  emptyState,
  MOVE_SLOTS,
  type MoveRef,
  otherSide,
  type SideIndex,
} from '../calc/calc.models';
import { sideSummary, situationsOf } from '../calc/conditions';
import type { CalcEngine } from '../calc/engine';
import { CalculatorService } from '../data/calculator.service';

const STORAGE_KEY = 'pdz-calculator';
const MOST_IMPORTED = 24;

interface Saved {
  readonly state: CalcState;
  readonly imported: readonly PokemonSet[];
}

interface Loaded {
  readonly ruleset: string;
  readonly engine: CalcEngine | null;
  readonly error: string | null;
}

function restored(): Saved {
  const saved = safeStorage.getJson<Partial<Saved>>(STORAGE_KEY);
  const state = saved?.state;
  if (!state?.ruleset || !Array.isArray(state.pokemon))
    return { state: emptyState(DEFAULT_RULESET), imported: [] };
  return {
    state: {
      ruleset: state.ruleset,
      pokemon: [state.pokemon[0] ?? null, state.pokemon[1] ?? null],
      sides: [
        { ...EMPTY_SIDE, ...state.sides?.[0] },
        { ...EMPTY_SIDE, ...state.sides?.[1] },
      ],
      field: { ...EMPTY_FIELD, ...state.field },
    },
    imported: Array.isArray(saved?.imported) ? saved.imported : [],
  };
}

function replaced<T>(
  pair: readonly [T, T],
  side: SideIndex,
  value: T,
): readonly [T, T] {
  return side === 0 ? [value, pair[1]] : [pair[0], value];
}

@Injectable()
export class CalcStore {
  private readonly service = inject(CalculatorService);
  private readonly saved = restored();
  private readonly raw = signal<CalcState>(this.saved.state);
  private readonly attempt = signal(0);
  private readonly picked = signal<MoveRef | null>(null);

  readonly imported = signal<readonly PokemonSet[]>(this.saved.imported);
  readonly ruleset = computed(() => this.raw().ruleset);

  private readonly loaded = toSignal(
    combineLatest([
      toObservable(this.ruleset),
      toObservable(this.attempt),
    ]).pipe(
      switchMap(([ruleset]) =>
        this.service.getEngine(ruleset).pipe(
          map((engine): Loaded => ({ ruleset, engine, error: null })),
          catchError((error) =>
            of<Loaded>({
              ruleset,
              engine: null,
              error: apiErrorMessage(error, 'The ruleset did not come back.'),
            }),
          ),
          startWith<Loaded>({ ruleset, engine: null, error: null }),
        ),
      ),
    ),
  );

  private readonly learnsets = toSignal(
    toObservable(this.ruleset).pipe(
      switchMap((ruleset) =>
        this.service
          .getLearnsets(ruleset)
          .pipe(startWith(new Map<string, ReadonlySet<string>>())),
      ),
    ),
    { initialValue: new Map<string, ReadonlySet<string>>() },
  );

  readonly engine = computed(() => {
    const loaded = this.loaded();
    return loaded?.ruleset === this.ruleset() ? loaded.engine : null;
  });
  readonly error = computed(() => this.loaded()?.error ?? null);

  readonly state = computed(() => {
    const engine = this.engine();
    return engine ? engine.fitState(this.raw()) : this.raw();
  });
  readonly field = computed(() => this.state().field);
  readonly ready = computed(() => this.state().pokemon.every(Boolean));

  readonly answers = computed<readonly (CalcAnswer | null)[][]>(() => {
    const engine = this.engine();
    const state = this.state();
    return ([0, 1] as const).map((side) =>
      Array.from({ length: MOVE_SLOTS }, (_, slot) =>
        engine ? engine.answer(state, { side, slot }) : null,
      ),
    );
  });

  readonly situations = computed(() => {
    const engine = this.engine();
    const state = this.state();
    return ([0, 1] as const).map((side) => {
      const pokemon = state.pokemon[side];
      return situationsOf(
        state,
        side,
        engine && pokemon ? engine.moveTypes(pokemon) : [],
      );
    });
  });

  readonly summaries = computed(() =>
    ([0, 1] as const).map((side) =>
      sideSummary(
        this.state(),
        side,
        this.situations()[side],
        (id) => this.engine()?.nameOf('abilities', id) ?? id,
      ),
    ),
  );

  readonly speeds = computed(() => {
    const engine = this.engine();
    const state = this.state();
    return ([0, 1] as const).map((side) => engine?.speed(state, side) ?? null);
  });

  readonly selected = computed<MoveRef | null>(() => {
    const answers = this.answers();
    const picked = this.picked();
    if (picked && answers[picked.side][picked.slot]) return picked;
    let best: MoveRef | null = null;
    let most = -1;
    for (const side of [0, 1] as const)
      answers[side].forEach((answer, slot) => {
        if (answer?.kind !== 'hit' || answer.maxPercent <= most) return;
        most = answer.maxPercent;
        best = { side, slot };
      });
    return best;
  });

  readonly detail = computed(() => {
    const engine = this.engine();
    const selected = this.selected();
    return engine && selected ? engine.detail(this.state(), selected) : null;
  });

  constructor() {
    effect(() =>
      safeStorage.setJson(STORAGE_KEY, {
        state: this.raw(),
        imported: this.imported(),
      } satisfies Saved),
    );
  }

  retry(): void {
    this.attempt.update((count) => count + 1);
  }

  select(ref: MoveRef): void {
    this.picked.set(ref);
  }

  setRuleset(ruleset: string): void {
    this.raw.update((state) => ({ ...state, ruleset }));
  }

  learns(id: string): ReadonlySet<string> | undefined {
    const learnsets = this.learnsets();
    return (
      learnsets.get(id) ?? learnsets.get(this.engine()?.baseSpecies(id) ?? id)
    );
  }

  choose(side: SideIndex, id: string | null): void {
    this.put(side, id ? (this.engine()?.create(id) ?? null) : null);
  }

  put(side: SideIndex, pokemon: CalcPokemon | null): void {
    const state = this.state();
    this.raw.set({
      ...state,
      pokemon: replaced(state.pokemon, side, pokemon),
    });
  }

  patch(side: SideIndex, change: Partial<CalcPokemon>): void {
    const pokemon = this.state().pokemon[side];
    if (pokemon) this.put(side, { ...pokemon, ...change });
  }

  patchMove(side: SideIndex, slot: number, change: Partial<CalcMove>): void {
    const pokemon = this.state().pokemon[side];
    if (!pokemon) return;
    this.patch(side, {
      moves: pokemon.moves.map((move, index) =>
        index === slot ? { ...move, ...change } : move,
      ),
    });
  }

  patchSide(side: SideIndex, change: Partial<CalcSide>): void {
    const state = this.state();
    this.raw.set({
      ...state,
      sides: replaced(state.sides, side, { ...state.sides[side], ...change }),
    });
  }

  clearSide(side: SideIndex): void {
    this.patchSide(side, EMPTY_SIDE);
    this.patch(side, {
      charged: false,
      flashFire: false,
      slowStart: true,
      justSwitchedIn: false,
      fallenAllies: 0,
    });
  }

  updateSet(side: SideIndex, change: (set: PokemonSet) => PokemonSet): void {
    const engine = this.engine();
    const pokemon = this.state().pokemon[side];
    if (engine && pokemon)
      this.put(side, engine.withSet(pokemon, change(engine.toSet(pokemon))));
  }

  patchField(change: Partial<CalcField>): void {
    const state = this.state();
    this.raw.set({ ...state, field: { ...state.field, ...change } });
  }

  swap(): void {
    const state = this.state();
    const { pokemon, sides } = state;
    this.raw.set({
      ...state,
      pokemon: [pokemon[1], pokemon[0]],
      sides: [sides[1], sides[0]],
    });
    this.picked.update(
      (picked) => picked && { ...picked, side: otherSide(picked.side) },
    );
  }

  applyEntry(): boolean {
    const entered = this.engine()?.entered(this.state());
    if (entered) this.raw.set(entered);
    return !!entered;
  }

  importText(side: SideIndex, text: string): string | null {
    const engine = this.engine();
    if (!engine) return 'The ruleset is still loading.';
    const sets = text
      .split(/\n\s*\n/)
      .map((block) => importSetInto(block, engine.statSystem))
      .filter((set): set is PokemonSet => !!set);
    if (sets.length === 0) return 'Paste a set first.';
    const usable = sets.filter((set) => engine.create(set.id));
    if (usable.length === 0) return 'That Pokémon is not in this ruleset.';
    this.use(side, usable[0]);
    if (usable.length > 1)
      this.imported.update((known) =>
        [
          ...usable,
          ...known.filter(
            (set) =>
              !usable.some(
                (fresh) => JSON.stringify(fresh) === JSON.stringify(set),
              ),
          ),
        ].slice(0, MOST_IMPORTED),
      );
    return null;
  }

  use(side: SideIndex, set: PokemonSet): void {
    this.put(side, this.engine()?.fromSet(set) ?? null);
  }

  exportText(side: SideIndex): string {
    const engine = this.engine();
    const pokemon = this.state().pokemon[side];
    if (!engine || !pokemon) return '';
    const names: NameResolver = {
      species: (id) => engine.nameOf('species', id),
      move: (id) => engine.nameOf('moves', id),
      item: (id) => engine.nameOf('items', id),
      ability: (id) => engine.nameOf('abilities', id),
    };
    return exportSet(engine.toSet(pokemon), engine.statSystem, names);
  }
}
