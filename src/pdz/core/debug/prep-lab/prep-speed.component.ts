import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import {
  type Build,
  type Member,
  PrepLabStore,
  type Side,
} from './prep-lab.store';

const FROM_FIELD = ['Tailwind'];
const SHORT: Record<string, string> = {
  'Choice Scarf': 'Scarf',
  Paralysis: 'Para',
  Protosynthesis: 'Proto',
  'Quark Drive': 'Quark',
};

@Component({
  selector: 'pdz-prep-speed',
  imports: [
    ButtonComponent,
    ChipComponent,
    IconComponent,
    MenuComponent,
    MenuTriggerDirective,
    SpriteComponent,
  ],
  templateUrl: './prep-speed.component.html',
  styleUrl: './prep-speed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrepSpeedComponent {
  protected readonly store = inject(PrepLabStore);

  readonly picked = output<Build>();
  readonly aimed = output<{ member: Member; speed: number }>();

  protected readonly shown = signal<ReadonlySet<string>>(new Set());
  protected readonly modifiers = computed(() =>
    (this.store.speedchart()?.modifiers ?? [])
      .filter((modifier) => !FROM_FIELD.includes(modifier))
      .sort((a, b) => Number(/^\d/.test(b)) - Number(/^\d/.test(a))),
  );

  private readonly sets = computed(() => {
    const picks = this.store.picks();
    const passed = picks.map((pick) => {
      if (!pick) return () => null;
      const build = this.store.active(pick);
      const now = this.store.speedIn(build);
      const before = this.store.speedBefore(build);
      return (speed: number) =>
        now > speed === before > speed ? null : now > speed ? 'up' : 'down';
    });
    const rows = new Map<number, [Build[], Build[]]>();
    for (const member of this.store.members()) {
      for (const build of this.store.buildsOf(member)) {
        const speed = this.store.speedIn(build);
        const row = rows.get(speed) ?? [[], []];
        const side = row[member.side];
        const twin = side.findIndex((other) => other.member === member);
        if (twin < 0) side.push(build);
        else if (build.on) side[twin] = build;
        rows.set(speed, row);
      }
    }
    return [...rows].map(([speed, teams]) => ({
      key: `${speed}`,
      speed,
      common: null,
      sides: teams.map((builds, side) => {
        const entries = builds.map((build) => ({
          build,
          on: build.on && build.member === picks[side as Side],
          name:
            this.store.buildsOf(build.member).length > 1
              ? `${build.forme.name}, ${build.label}`
              : build.forme.name,
        }));
        return {
          side,
          on: entries.some(({ on }) => on),
          passed: builds.length > 0 ? passed[side === 0 ? 1 : 0]!(speed) : null,
          entries,
        };
      }),
    }));
  });

  private readonly common = computed(() => {
    const shown = this.shown();
    const chart = this.store.speedchart();
    if (!chart || shown.size === 0) return [];
    const picks = this.store.picks();
    const alone = picks.filter((pick) => pick !== null).length === 1;
    return this.store
      .members()
      .filter(({ side }) => !alone || !picks[side])
      .flatMap((member) => {
        const field = this.store.tailwind()[member.side] ? 2 : 1;
        const own = this.store
          .buildsOf(member)
          .map((build) => this.store.speedIn(build));
        const chaser = picks[member.side === 0 ? 1 : 0];
        const active = this.store.active(member);
        return this.store
          .commonSpeeds(active)
          .filter(({ modifiers }) =>
            modifiers.every((modifier) => shown.has(modifier)),
          )
          .map(({ speed, modifiers }) => ({
            speed: speed * field,
            note: modifiers.join(' '),
            short: modifiers
              .map((modifier) => SHORT[modifier] ?? modifier)
              .join(' '),
          }))
          .filter(({ speed }) => !own.includes(speed))
          .map(({ speed, note, short }) => ({
            key: `${member.id}:${note}`,
            speed,
            common: {
              member,
              forme: active.forme,
              note,
              short,
              chaser,
              blocked: !!chaser && !this.store.aim(chaser, speed),
            },
            sides: [],
          }));
      });
  });

  protected readonly rows = computed(() => {
    const order = this.store.trickRoom() ? 1 : -1;
    return [...this.sets(), ...this.common()].sort(
      (a, b) => (a.speed - b.speed) * order,
    );
  });

  protected toggle(modifier: string): void {
    const next = new Set(this.shown());
    if (!next.delete(modifier)) next.add(modifier);
    this.shown.set(next);
  }

  protected chase(
    { member, chaser }: { member: Member; chaser: Member | null },
    speed: number,
  ): void {
    if (chaser) this.aimed.emit({ member: chaser, speed });
    else this.picked.emit(this.store.active(member));
  }

  protected about(
    {
      member,
      note,
      chaser,
    }: { member: Member; note: string; chaser: Member | null },
    speed: number,
  ): string {
    const who = `${this.store.nameOf(member)} at ${speed}, ${note}`;
    if (!chaser) return who;
    const pace = this.store.trickRoom() ? 'underspeed' : 'outspeed';
    return `Make ${this.store.nameOf(chaser)} ${pace} ${who}`;
  }
}
