import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { DurationInputComponent } from '@pdz/shared/inputs/duration/duration-input.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { PoolOrderComponent } from '../pool-order.component';
import {
  POOL_ROW_KEYS,
  POOL_ROW_LABELS,
  PoolRowKey,
  SharedPool,
  appliesTo,
  differencesText,
  fixedInPool,
} from '../pool-rules';
import { DraftPoolValue, canRevealOrder } from '../settings-schema';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { SettingRowComponent } from './setting-row.component';
import { pageForPoolKey } from './settings-pages';

@Component({
  selector: 'pdz-pool-rules-row',
  imports: [
    ButtonComponent,
    DisclosureComponent,
    DurationInputComponent,
    FormsModule,
    InputDirective,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    PoolOrderComponent,
    RouterLink,
    SegmentedComponent,
    SegmentedOptionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './pool-rules-row.component.html',
  styleUrl: './pool-rules-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoolRulesRowComponent {
  readonly pool = input.required<DraftPoolValue>();

  protected readonly store = inject(TournamentSettingsStore);
  private readonly dialog = inject(DialogService);

  protected readonly labels = POOL_ROW_LABELS;
  private readonly justAdded = computed(
    () => this.store.addedPoolId() === this.pool().id,
  );
  protected readonly opened = linkedSignal<boolean, boolean>({
    source: this.justAdded,
    computation: (added, previous) => added || !!previous?.value,
  });
  protected readonly own = computed(() =>
    this.store.visibleOwnKeys(this.pool()),
  );
  protected readonly available = computed(() => {
    const own = this.own();
    const { clockMode } = this.store.draft();
    return POOL_ROW_KEYS.filter(
      (key) =>
        !own.includes(key) &&
        !this.locked(key) &&
        appliesTo(key, this.pool(), clockMode),
    );
  });
  protected readonly differences = computed(() =>
    differencesText(this.own(), this.pool()),
  );
  protected readonly teamsText = computed(() => {
    const { length } = this.pool().teams;
    return `${length} ${length === 1 ? 'team' : 'teams'}`;
  });
  protected readonly problem = computed(() =>
    this.store.poolError(this.pool()),
  );
  protected readonly revealable = computed(() => canRevealOrder(this.pool()));
  protected readonly unsaved = computed(() =>
    this.store
      .changedPoolKeys(this.pool().id)
      .some((key) => pageForPoolKey(key) === 'draft'),
  );

  protected locked(key: PoolRowKey): boolean {
    return fixedInPool(key, this.pool());
  }

  protected change(key: PoolRowKey): void {
    this.store.setOwn(this.pool().id, key, this.pool()[key]);
  }

  protected set<K extends PoolRowKey>(key: K, value: SharedPool[K]): void {
    this.store.setOwn(this.pool().id, key, value);
  }

  protected setOrder(order: SharedPool['orderProgression'] | null): void {
    if (order) this.set('orderProgression', order);
  }

  protected follow(key: PoolRowKey): void {
    this.store.followShared(this.pool().id, key);
  }

  protected write(key: 'name' | 'orderRevealAt', value: string): void {
    this.store.write(key, value, this.pool().id);
  }

  protected async remove(): Promise<void> {
    const { id, name, teams } = this.pool();
    const count = teams.length;
    const confirmed = await this.dialog.confirm(`Delete ${name}?`, {
      message: count
        ? `Its ${count} ${count === 1 ? 'team goes' : 'teams go'} back to the unassigned list. Their rosters are not deleted.`
        : undefined,
      confirmLabel: 'Delete Pool',
      confirmColor: 'danger',
    });
    if (confirmed) this.store.removePool(id).subscribe();
  }
}
