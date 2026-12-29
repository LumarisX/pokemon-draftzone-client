import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { type SpreadId, SPREADS } from '@pdz/shared/widgets/set-editor/spreads';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { STATS } from '@pdz/shared/data';
import { statTableColor } from '@pdz/shared/data/stat-table/stat-table';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import {
  type Build,
  PrepLabStore,
  rangeText,
  type Side,
} from './prep-lab.store';
import { PrepTrendComponent } from './prep-trend.component';
import { PrepTypesComponent } from './prep-types.component';

const NEUTRAL_STAT = 80;

@Component({
  selector: 'pdz-prep-summary',
  imports: [
    ButtonComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    PrepTrendComponent,
    PrepTypesComponent,
    SpriteComponent,
  ],
  templateUrl: './prep-summary.component.html',
  styleUrl: './prep-summary.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrepSummaryComponent {
  protected readonly store = inject(PrepLabStore);
  private readonly toasts = inject(ToastService);

  readonly side = input.required<Side>();
  readonly picked = output<Build>();

  protected readonly stats = STATS;
  protected readonly spreads = SPREADS;
  protected readonly rival = computed(
    () => this.store.picks()[this.side() === 0 ? 1 : 0],
  );

  protected readonly rows = computed(() => {
    const rival = this.rival();
    const foe = rival && this.store.active(rival);
    const team = this.store.teams()[this.side()];
    const builds = foe
      ? team.flatMap((member) => this.store.buildsOf(member))
      : team.map((member) => this.store.active(member));
    return builds.map((build) => {
      const { member } = build;
      const { baseStats } = build.forme;
      const hits = foe
        ? [
            {
              hit: this.store.hardest(foe, build),
              before: this.store.hardestBefore(foe, build),
            },
            {
              hit: this.store.hardest(build, foe),
              before: this.store.hardestBefore(build, foe),
            },
          ].map(({ hit, before }, at) => ({
            at,
            hit,
            before,
            range: rangeText(hit) || 'No damage',
            move: hit?.max ? hit.move.name : '',
            ko: hit?.max ? hit.ko : '',
          }))
        : [];
      return {
        build,
        about: [
          foe && this.store.buildsOf(member).length > 1 ? build.label : '',
          this.store.spreadName(build),
          this.store.itemName(build.set.item ?? null),
        ]
          .filter(Boolean)
          .join(', '),
        hits,
        stats: STATS.map(({ id }) => ({
          id,
          value: baseStats[id],
          color: statTableColor(id, baseStats[id], NEUTRAL_STAT),
        })),
      };
    });
  });

  protected spread(spread: SpreadId): void {
    this.offerUndo(this.store.spreadTeam(this.side(), spread));
  }

  protected reset(): void {
    this.offerUndo(this.store.resetTeam(this.side()));
  }

  private offerUndo(undo: () => void): void {
    const team = this.store.teamNames()[this.side()];
    this.toasts.info(`Changed every ${team} set.`, {
      action: { label: 'Undo', run: undo },
    });
  }
}
