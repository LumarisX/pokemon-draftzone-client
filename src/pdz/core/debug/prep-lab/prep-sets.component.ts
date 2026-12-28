import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { type Member, PrepLabStore, rangeText } from './prep-lab.store';

@Component({
  selector: 'pdz-prep-sets',
  template: `
    <div
      class="sets__row sets__row--head"
      [class.sets__row--versus]="rival()"
      aria-hidden="true"
    >
      <span>Set</span>
      <span class="sets__num">Speed</span>
      @if (rival()) {
        <span class="sets__num">Deals</span>
        <span class="sets__num">Takes</span>
      }
    </div>
    @for (row of rows(); track row.build.key) {
      <button
        type="button"
        class="sets__row sets__row--pick"
        [class.sets__row--versus]="rival()"
        [class.sets__row--on]="row.build.on"
        [attr.aria-pressed]="row.build.on"
        (click)="store.choose(member(), row.build.index)"
      >
        <span class="sets__name">
          <span class="sets__label">{{ row.build.label }}</span>
          <span class="sets__about">{{ row.build.about }}</span>
        </span>
        <span class="sets__num">{{ row.speed }}</span>
        @for (hit of row.hits; track $index) {
          <span class="sets__num">{{ hit }}</span>
        }
      </button>
    }
  `,
  styleUrl: './prep-sets.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[attr.aria-label]': 'store.nameOf(member()) + " sets"',
  },
})
export class PrepSetsComponent {
  protected readonly store = inject(PrepLabStore);

  readonly member = input.required<Member>();
  readonly rival = input.required<Member | null>();

  protected readonly rows = computed(() => {
    const rival = this.rival();
    const foe = rival && this.store.active(rival);
    return this.store.buildsOf(this.member()).map((build) => ({
      build,
      speed: this.store.speedIn(build),
      hits: foe
        ? [this.store.hardest(build, foe), this.store.hardest(foe, build)].map(
            (hit) => rangeText(hit) || '0%',
          )
        : [],
    }));
  });
}
