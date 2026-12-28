import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { SpeedTier } from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { speedOf } from '../calc/damage';
import { type Pace, paceLimit, paceSet } from '../calc/pace';
import { MatchupStore } from '../state/matchup-store';

interface Rung {
  readonly key: string;
  readonly pokemon: { id: string; name: string; shiny?: boolean };
  readonly speed: number;
  readonly note: string;
  readonly side: 'active' | 'mine' | 'set' | 'tier';
  readonly target: boolean;
  readonly passed: 'gained' | 'lost' | null;
  readonly swaps?: boolean;
}

const isSpread = (modifier: string) =>
  /^\d+[+-]?(\s*\d+\s*ivs)?$/i.test(modifier.trim());

@Component({
  selector: 'pdz-set-speed',
  imports: [
    ButtonComponent,
    ChipComponent,
    HelpComponent,
    IconComponent,
    MenuComponent,
    MenuTriggerDirective,
    NgTemplateOutlet,
    SegmentedComponent,
    SegmentedOptionComponent,
    SpriteComponent,
  ],
  templateUrl: './set-speed.component.html',
  styleUrl: './set-speed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SetSpeedComponent {
  protected readonly builder = inject(MatchupStore);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  protected readonly pace = signal<Pace>('outspeed');
  protected readonly shown = signal<ReadonlySet<string>>(
    new Set(['252', '252+', '32', '32+']),
  );

  private readonly foes = computed(
    () => this.builder.matchup()?.speedchart.teams[1] ?? [],
  );
  private readonly foeFormes = computed(() =>
    this.foes().flatMap((foe) => {
      const speeds = new Set([foe.spe]);
      const megas = this.builder.team.calcData()?.megas ?? [];
      const formes = (foe.draftFormes ?? []).filter((forme) => {
        const pair = megas.some(({ base, mega }) => {
          const ids = [base.id, mega.id];
          return ids.includes(foe.id) && ids.includes(forme.id);
        });
        if (forme.spe === undefined || (speeds.has(forme.spe) && !pair))
          return false;
        speeds.add(forme.spe);
        return true;
      });
      return [
        { ...foe, drafted: foe.id },
        ...formes.map((forme) => ({
          id: forme.id,
          name: forme.name,
          shiny: foe.shiny,
          tiers: forme.tiers ?? [],
          drafted: foe.id,
        })),
      ];
    }),
  );
  private readonly modifiers = computed(
    () =>
      this.builder.matchup()?.speedchart.modifiers ?? [
        ...new Set(
          this.foes().flatMap((foe) =>
            foe.tiers.flatMap((tier) => tier.modifiers),
          ),
        ),
      ],
  );
  protected readonly spreads = computed(() =>
    this.modifiers().filter(isSpread),
  );
  protected readonly boosts = computed(() =>
    this.modifiers().filter((modifier) => !isSpread(modifier)),
  );
  protected readonly boostsShown = computed(
    () => this.boosts().filter((modifier) => this.shown().has(modifier)).length,
  );

  private readonly speed = computed(() => {
    const set = this.builder.team.activeSet();
    const fighter = set && this.builder.fighter(set);
    return fighter ? speedOf(fighter) : 0;
  });
  private readonly previousSpeed = computed(() => {
    const set = this.builder.baseline();
    const fighter = set && this.builder.fighter(set);
    return fighter ? speedOf(fighter) : null;
  });

  private readonly limit = computed(() => {
    const set = this.builder.team.activeSet();
    const base = set && this.builder.baseStatsOf(set);
    return base
      ? paceLimit(set, this.builder.team.statRules(), base, this.pace())
      : null;
  });

  protected readonly rungs = computed<Rung[]>(() => {
    const shown = this.shown();
    const speed = this.speed();
    const before = this.previousSpeed();
    const active = this.builder.team.activeIndex();
    const visible = (tier: SpeedTier) =>
      tier.modifiers.every((modifier) => shown.has(modifier));
    const target = this.builder.targetRow();
    const passed = (rival: number) =>
      before === null || speed > rival === before > rival
        ? null
        : speed > rival
          ? ('gained' as const)
          : ('lost' as const);
    const sets = this.builder.rows().flatMap((row) =>
      [row.set, this.builder.otherFoe(row.set)].flatMap((set) => {
        const fighter = set && this.builder.foeFighter(set);
        if (!fighter) return [];
        const speed = speedOf(fighter);
        return [
          {
            key: `set:${row.index}:${fighter.id}`,
            pokemon: {
              id: fighter.id,
              name: this.builder.foeName(set),
              shiny: set.shiny,
            },
            speed,
            note: 'Set',
            side: 'set' as const,
            target: row.index === target?.index,
            passed: passed(speed),
          },
        ];
      }),
    );
    const covered = new Set(
      sets.map((rung) => `${rung.pokemon.id}:${rung.speed}`),
    );
    const tiers = this.foeFormes().flatMap(({ drafted, ...foe }) =>
      foe.tiers
        .filter(visible)
        .filter((tier) => !covered.has(`${foe.id}:${tier.speed}`))
        .map((tier) => ({
          key: `${foe.id}:${tier.modifiers.join()}`,
          pokemon: foe,
          speed: tier.speed,
          note: tier.modifiers.join(' '),
          side: 'tier' as const,
          target:
            target !== null &&
            (foe.id === target.set.id ||
              drafted === target.species?.learnsetId),
          passed: passed(tier.speed),
        })),
    );
    const mine = this.builder.team.used().flatMap((index) => {
      const set = this.builder.team.sets()[index]!;
      const evolved = this.builder.team.evolved();
      const states = this.builder.team.megaOf(set)?.ready
        ? [evolved, !evolved]
        : [evolved];
      return states.flatMap((state) => {
        const forme = this.builder.formeOf(set, state);
        const fighter = this.builder.fighter(set, state);
        if (!forme || !fighter) return [];
        const swaps = state !== evolved;
        return [
          {
            key: `me:${set.id}:${forme.id}`,
            pokemon: {
              id: forme.id,
              name: set.nickname || forme.name,
              shiny: set.shiny,
            },
            speed: speedOf(fighter),
            note: fighter.item === 'choicescarf' ? 'Choice Scarf' : '',
            side:
              index === active && !swaps
                ? ('active' as const)
                : ('mine' as const),
            target: false,
            passed: null,
            swaps: index === active && swaps,
          },
        ];
      });
    });
    return [...sets, ...tiers, ...mine].sort(
      (a, b) => b.speed - a.speed || a.key.localeCompare(b.key),
    );
  });

  constructor() {
    afterRenderEffect(() => {
      this.rungs();
      const list = this.list().nativeElement;
      const active = list.querySelector<HTMLElement>('[data-side="active"]');
      if (active) {
        list.scrollTop =
          active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
      }
    });
  }

  protected toggle(modifier: string): void {
    const next = new Set(this.shown());
    if (!next.delete(modifier)) next.add(modifier);
    this.shown.set(next);
  }

  protected reaches(rung: Rung): boolean {
    if (rung.swaps) return true;
    const limit = this.limit();
    if (limit === null) return false;
    return this.pace() === 'outspeed' ? limit > rung.speed : limit < rung.speed;
  }

  protected setPace(rung: Rung): void {
    const store = this.builder.team;
    if (rung.swaps) {
      store.evolved.set(!store.evolved());
      return;
    }
    const set = store.activeSet();
    const base = set && this.builder.baseStatsOf(set);
    if (!base) return;
    const next = paceSet(set, store.statRules(), base, rung.speed, this.pace());
    if (next) store.updateActive(() => next);
  }
}
