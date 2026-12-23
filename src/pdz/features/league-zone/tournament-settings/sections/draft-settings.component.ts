import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { DurationInputComponent } from '@pdz/shared/inputs/duration/duration-input.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { PickOrderDiagramComponent } from '../pick-order-diagram.component';
import { PoolOrderComponent } from '../pool-order.component';
import { SharedKey, SharedPool } from '../pool-rules';
import {
  SettingsValue,
  TIMEZONES,
  TierRequirement,
  canRevealOrder,
  draftNotStarted,
} from '../settings-schema';
import { TierListPanelComponent } from '../tier-list-panel.component';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { ClockDiagramComponent } from './clock-diagram.component';
import { LockButtonComponent } from './lock-button.component';
import { PauseBarComponent } from './pause-bar.component';
import { PoolRulesRowComponent } from './pool-rules-row.component';
import { SettingRowComponent } from './setting-row.component';
import {
  RangeEdge,
  hasTierLimits,
  moveRange,
  requiredPicks,
  rosterSpots,
  skipLengths,
} from './settings-model';

@Component({
  selector: 'pdz-draft-settings',
  imports: [
    ButtonComponent,
    CardComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    ClockDiagramComponent,
    DisclosureComponent,
    DurationInputComponent,
    EmptyStateComponent,
    FormsModule,
    HelpComponent,
    IconComponent,
    InputDirective,
    LockButtonComponent,
    NgTemplateOutlet,
    PauseBarComponent,
    PickOrderDiagramComponent,
    PoolOrderComponent,
    PoolRulesRowComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SettingRowComponent,
    SlideToggleComponent,
    TierListPanelComponent,
  ],
  templateUrl: './draft-settings.component.html',
  styleUrl: './settings-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftSettingsComponent {
  protected readonly store = inject(TournamentSettingsStore);

  protected readonly timezones = TIMEZONES;
  protected readonly orderFixed = computed(() =>
    this.split()
      ? 'A pool has started. Change the others under Pools.'
      : "Pick order can't change once the draft starts.",
  );
  protected readonly clockFixed =
    "The clock type can't change once a draft starts.";

  protected readonly value = this.store.draft;
  protected readonly rules = this.store.shared;
  protected readonly hasPools = computed(() => this.store.poolCount() > 0);
  protected readonly split = computed(() => !this.store.collapsed());
  protected readonly pool = computed(() =>
    this.split() ? null : (this.store.pools()[0] ?? null),
  );
  protected readonly advancedOpen = signal(false);
  protected readonly teamsOpen = signal<boolean | null>(null);

  protected readonly draftStarted = computed(() =>
    this.store.pools().some((pool) => !draftNotStarted(pool.status)),
  );

  protected readonly allStarted = computed(
    () =>
      this.hasPools() &&
      this.store.pools().every((pool) => !draftNotStarted(pool.status)),
  );
  protected readonly openings = computed(() =>
    this.hasPools()
      ? this.store
          .pools()
          .filter((pool) => draftNotStarted(pool.status) && pool.draftStart)
          .map((pool) => pool.draftStart)
      : [this.rules().draftStart].filter(Boolean),
  );
  protected readonly autoStartNote = computed(() => {
    if (this.allStarted()) return null;
    if (!this.openings().length) return 'Set an opening time first.';
    const now = Date.now();
    return this.value().autoStartDrafts &&
      this.openings().some((at) => new Date(at).getTime() <= now)
      ? 'The opening time has passed, so drafting starts once it can.'
      : null;
  });

  protected readonly spots = computed(() => rosterSpots(this.value()));
  private readonly required = computed(() => requiredPicks(this.value()));
  protected readonly overfull = computed(
    () => this.required() > this.value().draftCountMax,
  );
  protected readonly spotsText = computed(() => {
    const value = this.value();
    const required = this.required();
    if (this.overfull())
      return `Tiers require ${required} picks, but a roster holds ${value.draftCountMax}.`;
    const open = Math.max(0, value.draftCountMin - required);
    const optional =
      value.draftCountMax - Math.max(value.draftCountMin, required);
    return [
      required && `${required} from set tiers`,
      open && `${open} from any tier`,
      optional > 0 && `${optional} optional`,
    ]
      .filter(Boolean)
      .join(', ');
  });
  protected readonly limited = computed(() => hasTierLimits(this.value()));
  protected readonly tierRulesText = computed(() => {
    const required = this.required();
    const capped = this.value().tierRequirements.filter(
      ({ max }) => max !== null,
    ).length;
    return (
      [
        required && `${required} required`,
        capped && `${capped} ${capped === 1 ? 'tier' : 'tiers'} capped`,
      ]
        .filter(Boolean)
        .join(', ') || 'No limits'
    );
  });
  protected readonly tierRows = computed(() =>
    this.store.artifacts().tierList.tiers.map((tier) => {
      const rule = this.value().tierRequirements.find(
        ({ tierId }) => tierId === tier.id,
      );
      return {
        ...tier,
        required: rule?.required ?? 0,
        max: rule?.max ?? null,
      };
    }),
  );

  protected readonly bankError = computed(() =>
    this.store.errorFor('clock.bank'),
  );
  protected readonly pauseError = computed(() =>
    this.store.errorFor('clock.pauses'),
  );
  protected readonly timed = computed(() => {
    const pools = this.store.pools();
    return (
      !pools.length ||
      pools.some((pool) => pool.sequentialTurns) ||
      !!this.bankError() ||
      !!this.pauseError()
    );
  });
  protected readonly clockRules = computed(
    () => this.timed() && this.value().clockMode !== 'none',
  );
  protected readonly hasAdvanced = computed(
    () =>
      this.hasPools() ||
      this.value().pointTotalEnabled ||
      this.limited() ||
      this.clockRules(),
  );

  protected readonly skips = computed(() =>
    skipLengths(this.rules().pickTimerMinutes, this.value().skipPenalty),
  );
  protected readonly turnHelp = computed(() =>
    this.value().onTimeout === 'skip'
      ? 'A team that runs out picks at the end of the round.'
      : 'The turn stays open after time runs out.',
  );
  protected readonly revealable = computed(() => {
    const pool = this.pool();
    return !!pool && canRevealOrder(pool);
  });
  protected readonly teamsText = computed(() => {
    const pool = this.pool();
    if (!pool) return '';
    const { teams, useRandomSeeding, sequentialTurns } = pool;
    const count = `${teams.length} ${teams.length === 1 ? 'team' : 'teams'}`;
    if (!sequentialTurns) return count;
    return `${count}, ${useRandomSeeding ? 'random order' : 'order set by you'}`;
  });

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K] | null,
  ): void {
    if (value !== null) this.store.write(key, value);
  }

  protected setShared<K extends SharedKey>(
    key: K,
    value: SharedPool[K] | null,
  ): void {
    if (value !== null) this.store.setShared(key, value);
  }

  protected setRevealAt(value: string): void {
    const pool = this.pool();
    if (pool) this.store.write('orderRevealAt', value, pool.id);
  }

  protected count(value: string | number | null): number {
    return Math.max(0, Math.floor(Number(value) || 0));
  }

  protected setRosterSize(edge: RangeEdge, event: Event): void {
    const field = event.target as HTMLInputElement;
    const size = Math.max(1, this.count(field.value));
    const { min, max } = moveRange(
      { min: this.value().draftCountMin, max: this.value().draftCountMax },
      edge,
      size,
    );
    this.set('draftCountMin', min);
    this.set('draftCountMax', max);
    field.value = String(size);
  }

  private setTier(
    tierId: string,
    patch: Partial<Omit<TierRequirement, 'tierId'>>,
  ): void {
    this.set(
      'tierRequirements',
      this.tierRows().map(({ id, required, max }) => ({
        tierId: id,
        required,
        max,
        ...(id === tierId ? patch : {}),
      })),
    );
  }

  protected setTierRange(tierId: string, edge: RangeEdge, event: Event): void {
    const field = event.target as HTMLInputElement;
    const tier = this.tierRows().find(({ id }) => id === tierId);
    if (!tier) return;
    if (edge === 'max' && !field.value) {
      this.setTier(tierId, { max: null });
      return;
    }
    const picks = this.count(field.value);
    const { min, max } = moveRange(
      { min: tier.required, max: tier.max },
      edge,
      picks,
    );
    this.setTier(tierId, { required: min, max });
    field.value = String(picks);
  }

  protected addPool(): void {
    this.store.addPool(this.store.nextPoolName()).subscribe();
  }
}
