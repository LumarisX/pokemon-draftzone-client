import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PoolOrderComponent } from '@pdz/features/league-zone/tournament-settings/pool-order.component';
import { DraftPoolValue } from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DurationInputComponent } from '@pdz/shared/inputs/duration/duration-input.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { LabSettingsStore } from './lab-settings.store';
import { LabPoolsStore, poolStarted } from './lab-pools.store';
import {
  SHARED_KEYS,
  SHARED_LABELS,
  SharedKey,
  SharedPool,
  appliesTo,
  differencesText,
  fixedOnceStarted,
} from './pool-rules';
import { SettingRowComponent } from '@pdz/features/league-zone/tournament-settings/sections/setting-row.component';
import { endsBeforeStart } from './settings-lab.model';

@Component({
  selector: 'pdz-pool-row',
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
    SegmentedComponent,
    SegmentedOptionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './pool-row.component.html',
  styleUrl: './pool-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoolRowComponent {
  readonly pool = input.required<DraftPoolValue>();
  readonly unsaved = input(false);

  private readonly store = inject(LabSettingsStore);
  private readonly rules = inject(LabPoolsStore);

  protected readonly labels = SHARED_LABELS;
  protected readonly opened = signal(false);
  protected readonly started = computed(() => poolStarted(this.pool()));
  protected readonly own = computed(() =>
    this.rules.visibleOverrides(this.pool()),
  );
  protected readonly available = computed(() => {
    const own = this.own();
    const { clockMode } = this.store.draft();
    return SHARED_KEYS.filter(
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
  protected readonly backwards = computed(
    () =>
      this.own().some((key) => key === 'draftStart' || key === 'draftEnd') &&
      endsBeforeStart(this.pool().draftStart, this.pool().draftEnd),
  );

  protected locked(key: SharedKey): boolean {
    return this.started() && fixedOnceStarted(key);
  }

  protected change(key: SharedKey): void {
    this.rules.setOwn(this.pool().id, key, this.pool()[key]);
  }

  protected set<K extends SharedKey>(key: K, value: SharedPool[K]): void {
    this.rules.setOwn(this.pool().id, key, value);
  }

  protected setOrder(order: SharedPool['orderProgression'] | null): void {
    if (order) this.set('orderProgression', order);
  }

  protected follow(key: SharedKey): void {
    this.rules.followShared(this.pool().id, key);
  }
}
