import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  type CalcAnswer,
  type CalcPokemon,
  type CalcState,
  emptyState,
  type SideIndex,
} from '@pdz/features/tools/calculator/calc/calc.models';
import type { CalcEngine } from '@pdz/features/tools/calculator/calc/engine';
import { CalculatorService } from '@pdz/features/tools/calculator/data/calculator.service';
import type { PokemonSet, Stat } from '@pdz/sets';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';

interface Loaded {
  readonly engine: CalcEngine | null;
  readonly error: string | null;
}

const LOADING: Loaded = { engine: null, error: null };
const LOWEST = 1;
const HIGHEST = 255;
const CATEGORY: Partial<Record<Stat, string>> = {
  atk: 'Physical',
  def: 'Physical',
  spa: 'Special',
  spd: 'Special',
};
const HEADINGS: Record<Stat, string> = {
  hp: 'Damage Taken',
  atk: 'Damage Dealt',
  def: 'Damage Taken',
  spa: 'Damage Dealt',
  spd: 'Damage Taken',
  spe: 'Turn Order',
};
const NOTHING: Record<Stat, string> = {
  hp: 'These opponents have no attacks.',
  atk: 'None of these moves use Attack.',
  def: 'No opponent attacks hit Defense.',
  spa: 'None of these moves use Sp. Attack.',
  spd: 'No opponent attacks hit Sp. Defense.',
  spe: '',
};

function result(answer: CalcAnswer | null): string {
  return answer?.kind === 'hit'
    ? `${answer.min} ${answer.max} ${answer.percent}`
    : '';
}

@Component({
  selector: 'pdz-stat-damage',
  imports: [
    EmptyStateComponent,
    PokemonTypeComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
  ],
  template: `
    <h4 class="damage__title">{{ heading() }}</h4>
    @if (loaded().error; as message) {
      <pdz-empty-state
        size="sm"
        kind="error"
        heading="Damage Did Not Load"
        [message]="message"
        retry="event"
        (retried)="retry()"
      />
    } @else if (!loaded().engine) {
      <pdz-skeleton-layout layout="list" count="4" />
    } @else if (stat() === 'spe') {
      <ol class="damage__list">
        @for (entry of order(); track $index) {
          <li class="speed" [class.speed--mine]="entry.mine">
            <pdz-sprite
              size="sm"
              [pokemon]="{ id: entry.id, name: entry.name }"
            />
            <span class="speed__name">{{ entry.name }}</span>
            <span class="speed__total">{{ entry.speed }}</span>
          </li>
        }
      </ol>
    } @else {
      <ul class="damage__list" [attr.data-taken]="taken() ? '' : null">
        @for (foe of foes(); track $index) {
          <li class="foe">
            <pdz-sprite size="sm" [pokemon]="{ id: foe.id, name: foe.name }" />
            <div class="foe__lines">
              <span class="foe__name">{{ foe.name }}</span>
              @for (line of foe.lines; track line.slot) {
                <div class="line">
                  <pdz-pokemon-type
                    size="sm"
                    content="icon"
                    [type]="line.answer.type"
                  />
                  <span class="line__move">{{ line.answer.name }}</span>
                  @if (line.answer.kind === 'hit') {
                    @if (line.answer.max > 0) {
                      <span class="line__percent">{{
                        line.answer.percent
                      }}</span>
                    }
                    <span
                      class="line__ko"
                      [class.line__ko--sure]="line.answer.kills"
                      >{{ line.answer.ko }}</span
                    >
                  } @else {
                    <span class="line__reason">{{ line.answer.reason }}</span>
                  }
                </div>
              }
            </div>
          </li>
        } @empty {
          <li class="damage__none">{{ nothing() }}</li>
        }
      </ul>
    }
  `,
  styleUrl: './stat-damage.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatDamageComponent {
  readonly ruleset = input.required<string>();
  readonly set = input.required<PokemonSet>();
  readonly stat = input.required<Stat>();
  readonly opponents = input.required<readonly PokemonSet[]>();

  private readonly service = inject(CalculatorService);
  private readonly attempt = signal(0);

  protected readonly loaded = toSignal(
    combineLatest([
      toObservable(this.ruleset),
      toObservable(this.attempt),
    ]).pipe(
      switchMap(([ruleset]) =>
        this.service.getEngine(ruleset).pipe(
          map((engine): Loaded => ({ engine, error: null })),
          catchError((error) =>
            of<Loaded>({
              engine: null,
              error: apiErrorMessage(error, 'The damage data did not load.'),
            }),
          ),
          startWith(LOADING),
        ),
      ),
    ),
    { initialValue: LOADING },
  );

  protected readonly heading = computed(() => HEADINGS[this.stat()]);
  protected readonly nothing = computed(() => NOTHING[this.stat()]);
  protected readonly taken = computed(() =>
    ['hp', 'def', 'spd'].includes(this.stat()),
  );

  private readonly me = computed(
    () => this.loaded().engine?.fromSet(this.set()) ?? null,
  );
  private readonly them = computed(() => {
    const engine = this.loaded().engine;
    return this.opponents()
      .map((set) => engine?.fromSet(set))
      .filter((foe): foe is CalcPokemon => !!foe);
  });

  protected readonly foes = computed(() => {
    const engine = this.loaded().engine;
    const me = this.me();
    const stat = this.stat();
    if (!engine || !me || stat === 'spe') return [];
    const side: SideIndex = this.taken() ? 1 : 0;
    const lowest = { ...me, baseStats: { [stat]: LOWEST } };
    const highest = { ...me, baseStats: { [stat]: HIGHEST } };
    const rows = this.them().map((foe) => {
      const ask = (self: CalcPokemon, slot: number) =>
        engine.answer(this.battle(self, foe), { side, slot });
      const moves = (side === 0 ? me : foe).moves;
      const asked = moves.flatMap(({ id }, slot) => {
        const answer = ask(me, slot);
        const category = engine.move(id)?.category;
        if (!answer || category === 'Status') return [];
        const blocked = answer.kind === 'refused' || answer.max === 0;
        return [
          {
            slot,
            answer,
            blocked,
            expected: stat === 'hp' || category === CATEGORY[stat],
            uses:
              !blocked &&
              result(ask(lowest, slot)) !== result(ask(highest, slot)),
          },
        ];
      });
      return { foe, asked };
    });
    const mine = rows.flatMap(({ asked }) => (side === 0 ? asked : []));
    const known = (slot: number) =>
      mine.filter((line) => line.slot === slot && !line.blocked);
    return rows
      .map(({ foe, asked }) => ({
        id: foe.id,
        name: engine.nameOf('species', foe.id),
        lines: asked.filter(({ slot, blocked, expected, uses }): boolean => {
          if (!blocked) return uses;
          const landed = known(slot);
          return landed.length > 0
            ? landed.some((line) => line.uses)
            : expected;
        }),
      }))
      .filter(({ lines }) => lines.length > 0);
  });

  protected readonly order = computed(() => {
    const engine = this.loaded().engine;
    const me = this.me();
    if (!engine || !me || this.stat() !== 'spe') return [];
    const entry = (self: CalcPokemon, foe: CalcPokemon, mine: boolean) => ({
      id: self.id,
      name: engine.nameOf('species', self.id),
      speed: engine.speed(this.battle(self, foe), 0) ?? 0,
      mine,
    });
    const them = this.them();
    return [
      entry(me, them[0] ?? me, true),
      ...them.map((foe) => entry(foe, me, false)),
    ].sort((a, b) => b.speed - a.speed);
  });

  protected retry(): void {
    this.attempt.update((count) => count + 1);
  }

  private battle(me: CalcPokemon, foe: CalcPokemon): CalcState {
    return { ...emptyState(this.ruleset()), pokemon: [me, foe] };
  }
}
