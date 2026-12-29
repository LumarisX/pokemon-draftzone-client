import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import {
  HP_MILESTONES,
  type HpResidue,
  matchesMilestone,
  MAX_IV,
  maxStat,
  minStat,
  type PokemonSet,
  points,
  resetStats,
  setNature,
  setStats,
  spentPoints,
  type Stat,
  STATS,
  type StatsTable,
  type StatSystem,
  wastedEvs,
  withIv,
  withNature,
  withPoints,
} from '@pdz/sets';
import type { KoChange } from '../calc/ko-changes';
import {
  buildNotches,
  nearestIndex,
  statSteps,
  totalSteps,
  valueAt,
  withTotal,
} from '../calc/notches';
import type { MoveKoChanges } from '../state/matchup-store';
import { StepTrackComponent } from './step-track.component';

@Component({
  selector: 'pdz-set-stats',
  imports: [
    ButtonComponent,
    HelpComponent,
    InputDirective,
    SegmentedComponent,
    SegmentedOptionComponent,
    StepTrackComponent,
  ],
  templateUrl: './set-stats.component.html',
  styleUrl: './set-stats.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-side]': 'side()', '[attr.data-view]': 'view()' },
})
export class SetStatsComponent {
  readonly set = input.required<PokemonSet>();
  readonly base = input.required<StatsTable | null>();
  readonly rules = input.required<StatSystem>();
  readonly koChanges =
    input.required<
      (stat: Stat, totals: readonly number[]) => readonly MoveKoChanges[]
    >();
  readonly side = input<0 | 1>(0);
  readonly view = input<'all' | 'list' | 'editor'>('all');
  readonly pick = input<Stat | null>('spe');
  readonly changed = output<(set: PokemonSet) => PokemonSet>();
  readonly pickChange = output<Stat>();

  protected readonly parts = ['bare', 'ivs', 'gained', 'points'] as const;
  protected readonly help = [
    'Taller blocks give an extra stat from your nature.',
    'Pick an opponent to see where KOs change.',
  ];
  protected readonly maxIv = MAX_IV;
  protected readonly divisors = HP_MILESTONES;
  protected readonly divisor = signal(0);
  protected readonly residue = signal<HpResidue>(1);
  protected readonly picked = linkedSignal(() => this.pick());

  protected readonly rows = computed(() => {
    const set = this.set();
    const baseStats = this.base();
    const rules = this.rules();
    if (!baseStats) return [];
    const stats = setStats(set, rules, baseStats);
    const nature = setNature(set);
    const spent = points(set, rules);
    const divisor = this.divisor();
    const residue = this.residue();
    const left = this.left();
    return STATS.map(({ id, name, full }) => {
      const base = baseStats[id];
      const curve = {
        stat: id,
        base,
        iv: set.ivs[id],
        level: set.level,
        nature,
        rules,
      };
      const steps = statSteps(curve);
      const lands = (value: number) =>
        matchesMilestone(value, divisor, residue);
      const limited =
        id === 'hp' &&
        divisor > 0 &&
        steps.slice(1).some(({ value }) => lands(value));
      const notches = buildNotches(steps, (value) => !limited || lands(value));
      const plain = { ...curve, nature: undefined };
      const totals = totalSteps(curve);
      const matches = totals.map(({ value }) => value).filter(lands);
      const snaps =
        id === 'hp' &&
        divisor > 0 &&
        matches.some((total) => total > totals[0]!.value);
      const last = totals.length - 1;
      const track = {
        cells: totals.slice(1).map(({ value }) => value),
        stops: totals
          .filter(
            ({ value }, index) =>
              !snaps || index === 0 || index === last || lands(value),
          )
          .map(({ value }) => value),
        marks:
          id !== 'hp'
            ? totals.filter(({ jump }) => jump).map(({ value }) => value)
            : divisor > 0
              ? matches
              : [],
        investable: totals
          .filter(({ iv }) => iv === MAX_IV)
          .map(({ value }) => value),
        fromIvs: rules.usesIvs ? valueAt(curve, 0) : 0,
        reach: valueAt(
          { ...curve, iv: MAX_IV },
          Math.min(rules.perStatMax, spent[id] + left),
        ),
      };
      const value = stats[id];
      const unnatured = valueAt(plain, spent[id]);
      const unspent = valueAt(plain, 0);
      const ivs = unspent - valueAt({ ...plain, iv: 0 }, 0);
      const fromPoints = unnatured - unspent;
      const gained = Math.max(0, value - unnatured);
      return {
        id,
        name,
        full,
        base,
        bar: {
          bare: value - ivs - gained - fromPoints,
          ivs,
          gained,
          points: fromPoints,
        },
        value,
        points: spent[id],
        iv: set.ivs[id],
        floor: minStat(id, base, set.level, nature),
        ceiling: maxStat(id, base, set.level, rules, nature),
        track,
        wasted: spent[id] % rules.granularity > 0,
        raised: nature?.boost === id && nature.drop !== id,
        lowered: nature?.drop === id && nature.boost !== id,
        notches,
      };
    });
  });

  protected readonly focus = computed(() =>
    this.rows().find(({ id }) => id === this.picked()),
  );
  private readonly investable = computed(
    () => {
      const row = this.focus();
      return row
        ? { stat: row.id, totals: row.track.investable }
        : { stat: this.picked() ?? 'spe', totals: [] };
    },
    {
      equal: (a, b) => a.stat === b.stat && a.totals.join() === b.totals.join(),
    },
  );
  protected readonly kos = computed(() => {
    const { stat, totals } = this.investable();
    return this.koChanges()(stat, totals);
  });
  protected readonly flags = computed(() => [
    ...new Set(
      this.kos().flatMap(({ changes }) => changes.map(({ total }) => total)),
    ),
  ]);

  protected readonly scale = computed(() =>
    Math.max(1, ...this.rows().map(({ ceiling }) => ceiling)),
  );

  protected readonly spent = computed(() =>
    spentPoints(this.set(), this.rules()),
  );
  protected readonly remaining = computed(
    () => this.rules().total - this.spent(),
  );
  protected readonly unusable = computed(() =>
    wastedEvs(this.set(), this.rules()),
  );
  protected readonly left = computed(() =>
    Math.max(0, this.rules().usableTotal - this.spent()),
  );

  protected readonly hp = computed(() => this.rows()[0]?.value ?? 0);

  protected choose(stat: Stat): void {
    this.picked.set(stat);
    this.pickChange.emit(stat);
  }

  protected hits(divisor: number): boolean {
    return matchesMilestone(this.hp(), divisor, this.residue());
  }

  protected isCurrent(
    changes: readonly KoChange[],
    index: number,
    value: number,
  ): boolean {
    const next = changes[index + 1];
    return changes[index]!.total <= value && (!next || next.total > value);
  }

  protected setPoints(stat: Stat, value: number): void {
    const row = this.rows().find(({ id }) => id === stat);
    if (!row || Number.isNaN(value)) return;
    const nearest = row.notches[nearestIndex(row.notches, value)];
    if (nearest !== undefined) this.spend(stat, nearest);
  }

  protected setTotal(stat: Stat, value: number): void {
    const base = this.base();
    const rules = this.rules();
    if (base)
      this.changed.emit((set) =>
        withTotal(set, rules, base[stat], stat, value),
      );
  }

  protected typed(
    stat: Stat,
    field: 'points' | 'iv' | 'value',
    box: HTMLInputElement,
  ): void {
    const value = box.valueAsNumber;
    if (!Number.isNaN(value)) {
      if (field === 'points') this.setPoints(stat, value);
      else if (field === 'iv')
        this.changed.emit((set) => withIv(set, stat, value));
      else this.setTotal(stat, value);
    }
    const row = this.rows().find(({ id }) => id === stat);
    if (row) box.value = `${row[field]}`;
  }

  protected reset(): void {
    const rules = this.rules();
    this.changed.emit((set) => resetStats(set, rules));
  }

  protected toggleDivisor(divisor: number): void {
    this.divisor.set(this.divisor() === divisor ? 0 : divisor);
    this.snapHp();
  }

  protected setResidue(residue: HpResidue): void {
    this.residue.set(residue);
    this.snapHp();
  }

  private snapHp(): void {
    const hp = this.rows()[0];
    if (!hp || this.divisor() === 0 || hp.notches.length === 0) return;
    const nearest = hp.notches[nearestIndex(hp.notches, hp.points)]!;
    if (nearest !== hp.points) this.spend('hp', nearest);
  }

  protected nudgeNature(stat: Stat, direction: 'raise' | 'lower'): void {
    const nature = setNature(this.set());
    const active = nature && nature.boost !== nature.drop ? nature : null;
    const other: Stat = stat === 'atk' ? 'spa' : 'atk';
    const [mine, theirs] =
      direction === 'raise'
        ? [active?.boost, active?.drop]
        : [active?.drop, active?.boost];
    if (mine === stat) {
      this.swing(stat, stat);
      return;
    }
    const partner = theirs && theirs !== stat ? theirs : other;
    if (direction === 'raise') this.swing(stat, partner);
    else this.swing(partner, stat);
  }

  private spend(stat: Stat, value: number): void {
    const rules = this.rules();
    this.changed.emit((set) => withPoints(set, rules, stat, value));
  }

  private swing(boost: Stat, drop: Stat): void {
    this.changed.emit((set) => withNature(set, boost, drop));
  }
}
