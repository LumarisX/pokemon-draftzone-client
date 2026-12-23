import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PickOrderDiagramComponent } from '@pdz/features/league-zone/tournament-settings/pick-order-diagram.component';
import { PoolOrderComponent } from '@pdz/features/league-zone/tournament-settings/pool-order.component';
import {
  DraftPoolValue,
  SettingsValue,
  TierRequirement,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { TournamentSettingsStore } from '@pdz/features/league-zone/tournament-settings/tournament-settings.store';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SaveBarComponent } from '@pdz/shared/feedback/save-bar/save-bar.component';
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
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { SAMPLE_TEAMS } from './lab-fixtures';
import { LabListId, LabSettingsStore } from './lab-settings.store';
import { ClockDiagramComponent } from '@pdz/features/league-zone/tournament-settings/sections/clock-diagram.component';
import { DiscordSectionComponent } from './discord-section.component';
import { GeneralSectionComponent } from './general-section.component';
import {
  ApprovedBy,
  EXTRA_CHANNELS,
  EXTRA_SEASON_KEYS,
  LabExtras,
  LabExtrasStore,
} from './lab-extras.store';
import { LabPoolsStore } from './lab-pools.store';
import { ManageSectionComponent } from './manage-section.component';
import { PauseBarComponent } from '@pdz/features/league-zone/tournament-settings/sections/pause-bar.component';
import { PoolRowComponent } from './pool-row.component';
import { SHARED_KEYS, SharedKey, SharedPool } from './pool-rules';
import { SettingRowComponent } from '@pdz/features/league-zone/tournament-settings/sections/setting-row.component';
import { SignupSectionComponent } from './signup-section.component';
import {
  DISCORD_KEYS,
  GENERAL_KEYS,
  LAB_LOCKS,
  LAB_SECTIONS,
  LabLock,
  LabLockId,
  LabSectionId,
  LabStage,
  MatchPoints,
  RangeEdge,
  SIGNUP_KEYS,
  SIGN_UP_CHANNEL,
  changedKeys,
  customTiebreakers,
  discordErrors,
  endsBeforeStart,
  generalErrors,
  hasTierLimits,
  movePoints,
  moveRange,
  requiredPicks,
  rosterSpots,
  signUpErrors,
  skipLengths,
  tiebreakerOption,
  usualTiebreakers,
} from './settings-lab.model';

type PoolSample = 'one' | 'two' | 'sixteen';

const POOL_SAMPLES: Record<PoolSample, number> = {
  one: 1,
  two: 2,
  sixteen: 16,
};

const SHARED: ReadonlySet<string> = new Set(SHARED_KEYS);

type Snapshot = {
  value: SettingsValue;
  pools: DraftPoolValue[];
  extras: LabExtras;
};

const TIMEZONES = Intl.supportedValuesOf('timeZone').map((zone) => ({
  value: zone,
  label: zone.replaceAll('_', ' '),
}));

const SEASON_KEYS: ReadonlySet<keyof SettingsValue> = new Set([
  'seasonStart',
  'coachReporting',
  'matchupChat',
  'pointsWin',
  'pointsDraw',
  'pointsLoss',
  'diffMode',
  'tiebreakers',
  'forfeitGameDiff',
  'forfeitPokemonDiff',
  'tradePointLimitEnabled',
  'tradePointLimit',
]);

@Component({
  selector: 'pdz-settings-lab',
  imports: [
    ButtonComponent,
    CardComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    ClockDiagramComponent,
    DisclosureComponent,
    DiscordSectionComponent,
    DurationInputComponent,
    EmptyStateComponent,
    FormsModule,
    GeneralSectionComponent,
    HelpComponent,
    IconComponent,
    ManageSectionComponent,
    InputDirective,
    NgTemplateOutlet,
    PageComponent,
    PageHeaderComponent,
    PauseBarComponent,
    PickOrderDiagramComponent,
    PoolOrderComponent,
    PoolRowComponent,
    SaveBarComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
    SettingRowComponent,
    SignupSectionComponent,
    SlideToggleComponent,
  ],
  templateUrl: './settings-lab.component.html',
  styleUrl: './settings-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    LabExtrasStore,
    LabPoolsStore,
    LabSettingsStore,
    { provide: TournamentSettingsStore, useExisting: LabSettingsStore },
  ],
})
export class SettingsLabComponent {
  protected readonly store = inject(LabSettingsStore);
  protected readonly extras = inject(LabExtrasStore);
  protected readonly rules = inject(LabPoolsStore);
  protected readonly shared = this.rules.shared;

  private readonly dialog = inject(DialogService);

  protected readonly sections = LAB_SECTIONS;
  protected readonly timezones = TIMEZONES;
  protected readonly section = signal<LabSectionId>('draft');
  private readonly saved = signal<Snapshot>(this.snapshot());

  protected readonly stage = signal<LabStage>('before');
  private readonly unlocked = signal<readonly LabLockId[]>([]);
  protected readonly draftStarted = computed(() => this.stage() !== 'before');

  protected readonly value = this.store.draft;
  protected readonly tierList = computed(() => this.store.artifacts().tierList);
  protected readonly split = computed(() => this.store.poolCount() > 1);
  protected readonly poolSample = computed<PoolSample>(() => {
    const count = this.store.poolCount();
    return count === 1 ? 'one' : count === 2 ? 'two' : 'sixteen';
  });
  protected readonly pool = computed(() => this.store.pools()[0]);
  protected readonly anyOpens = computed(() =>
    this.store.pools().some((pool) => pool.draftStart),
  );
  protected readonly orderLockText = computed(() =>
    this.split()
      ? 'A pool has started. Change the others under Pools.'
      : "Pick order can't change once the draft starts.",
  );
  protected readonly timed = computed(() =>
    this.store.pools().some((pool) => pool.sequentialTurns),
  );

  protected readonly spots = computed(() => rosterSpots(this.value()));
  protected readonly required = computed(() => requiredPicks(this.value()));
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
    this.tierList().tiers.map((tier) => {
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

  protected readonly skips = computed(() =>
    skipLengths(this.shared().pickTimerMinutes, this.value().skipPenalty),
  );
  protected readonly turnHelp = computed(() =>
    this.value().onTimeout === 'skip'
      ? 'A team that runs out picks at the end of the round.'
      : 'The turn stays open after time runs out.',
  );
  protected readonly teamsText = computed(() => {
    const { teams, useRandomSeeding } = this.pool();
    const { sequentialTurns } = this.shared();
    const count = `${teams.length} ${teams.length === 1 ? 'team' : 'teams'}`;
    if (!sequentialTurns) return count;
    return `${count}, ${useRandomSeeding ? 'random order' : 'order set by you'}`;
  });

  private readonly changes = computed(() => {
    const { value, pools, extras } = this.saved();
    const now = this.value();
    const extrasNow = this.extras.value();
    const followsDifferential =
      value.diffMode !== now.diffMode &&
      !customTiebreakers(value) &&
      !customTiebreakers(now);
    const keys = changedKeys(value, now).filter(
      (key) => key !== 'tiebreakers' || !followsDifferential,
    );
    const within = (group: ReadonlySet<keyof SettingsValue>) =>
      keys.filter((key) => group.has(key)).length;
    const general = within(GENERAL_KEYS);
    const signup = within(SIGNUP_KEYS);
    const season =
      within(SEASON_KEYS) +
      EXTRA_SEASON_KEYS.filter((key) => extras[key] !== extrasNow[key]).length;
    const discordKeys = within(DISCORD_KEYS);
    const perPool = new Map(
      this.store.pools().map((pool) => {
        const before = pools.find(({ id }) => id === pool.id);
        const changed = before ? changedKeys(before, pool) : [];
        const own = extrasNow.overrides[pool.id] ?? [];
        const ownBefore = extras.overrides[pool.id] ?? [];
        const rules = SHARED_KEYS.filter(
          (key) =>
            own.includes(key) !== ownBefore.includes(key) ||
            (own.includes(key) && changed.includes(key)),
        ).length;
        const rest = changed.filter(
          (key) => key !== 'channelId' && !SHARED.has(key),
        ).length;
        return [pool.id, rules + rest];
      }),
    );
    const inPools = [...perPool.values()].reduce((sum, n) => sum + n, 0);
    const inShared =
      changedKeys(extras.shared, extrasNow.shared).length +
      Number(extras.autoStart !== extrasNow.autoStart);
    const channelsChanged = this.store
      .pools()
      .filter(
        (pool) =>
          pool.channelId !==
          (pools.find(({ id }) => id === pool.id)?.channelId ?? ''),
      ).length;
    const inChannels =
      Number(extras.poolChannels !== extrasNow.poolChannels) +
      (extrasNow.poolChannels ? channelsChanged : Math.min(1, channelsChanged));
    const discord =
      discordKeys +
      inChannels +
      EXTRA_CHANNELS.filter((key) => extras[key] !== extrasNow[key]).length;
    const draft =
      keys.length -
      general -
      signup -
      within(SEASON_KEYS) -
      discordKeys +
      inPools +
      inShared;
    return { general, signup, draft, season, discord, perPool };
  });
  protected readonly changeCount = computed(() => {
    const { general, signup, draft, season, discord } = this.changes();
    return general + signup + draft + season + discord;
  });

  protected readonly tiebreakers = computed(() =>
    this.value().tiebreakers.map(tiebreakerOption),
  );
  protected readonly tiebreakerText = computed(() =>
    this.tiebreakers()
      .map(({ label }) => label)
      .join(', then '),
  );
  protected readonly tradingAllowed = computed(() => {
    const { teamTrades, freeAgents } = this.extras.value();
    return teamTrades || freeAgents;
  });
  protected readonly replayGap = computed(
    () =>
      this.extras.value().requireReplays &&
      this.value().platforms.some((platform) => platform !== 'showdown'),
  );
  protected readonly draftBackwards = computed(() =>
    endsBeforeStart(this.shared().draftStart, this.shared().draftEnd),
  );
  protected readonly problems = computed(() => {
    const value = this.value();
    const draft = this.store
      .pools()
      .some((pool) => endsBeforeStart(pool.draftStart, pool.draftEnd));
    return LAB_SECTIONS.filter(
      ({ id }) =>
        (id === 'general' && Object.keys(generalErrors(value)).length) ||
        (id === 'signup' && Object.keys(signUpErrors(value)).length) ||
        (id === 'discord' && Object.keys(discordErrors(value)).length) ||
        (id === 'draft' && draft),
    );
  });
  protected readonly problemText = computed(() => {
    const elsewhere = this.problems().filter(({ id }) => id !== this.section());
    return elsewhere.length
      ? `Fix the problem in ${elsewhere.map(({ label }) => label).join(' and ')} first.`
      : null;
  });
  protected readonly savedQuestions = computed(
    () => this.saved().value.signUpQuestions,
  );

  protected readonly savedChannels = computed(() => {
    const { value, pools, extras } = this.saved();
    return new Map([
      [SIGN_UP_CHANNEL, value.discordSignUpChannelId],
      ...pools.map((pool) => [pool.id, pool.channelId] as const),
      ...EXTRA_CHANNELS.map((key) => [key, extras[key]] as const),
    ]);
  });

  protected linkServer(linked: boolean): void {
    const server: Partial<SettingsValue> = {
      discordGuildId: linked ? 'sample' : '',
      discordSignUpChannelId: '',
      discordCoachRoleId: '',
    };
    for (const [key, value] of Object.entries(server))
      this.store.write(key, value);
    for (const pool of this.store.pools())
      this.store.write('channelId', '', pool.id);
    for (const key of EXTRA_CHANNELS) this.extras.set(key, '');
    this.saved.update(({ value, pools, extras }) => ({
      extras: {
        ...extras,
        resultsChannelId: '',
        tradesChannelId: '',
        roundsChannelId: '',
      },
      value: { ...value, ...server },
      pools: pools.map((pool) => ({ ...pool, channelId: '' })),
    }));
  }

  protected lockText(id: LabLockId): LabLock {
    return LAB_LOCKS[id];
  }

  protected lockable(id: LabLockId): boolean {
    return id === 'standings'
      ? this.stage() === 'results'
      : this.draftStarted();
  }

  protected locked(id: LabLockId): boolean {
    return this.lockable(id) && !this.unlocked().includes(id);
  }

  protected async unlock(id: LabLockId): Promise<void> {
    const lock = LAB_LOCKS[id];
    const confirmed = await this.dialog.confirm(lock.unlockTitle, {
      message: lock.unlockMessage,
      confirmLabel: 'Unlock',
      confirmColor: 'danger',
    });
    if (confirmed) this.unlocked.update((ids) => [...ids, id]);
  }

  protected setStage(stage: unknown): void {
    this.revert();
    this.stage.set(stage as LabStage);
    this.applyStage();
  }

  protected poolUnsaved(id: string): boolean {
    return !!this.changes().perPool.get(id);
  }

  protected unsaved(id: LabSectionId): boolean {
    if (id === 'manage') return false;
    return this.changes()[id] > 0;
  }

  protected hasProblem(id: LabSectionId): boolean {
    return this.problems().some((section) => section.id === id);
  }

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K] | null,
  ): void {
    this.store.write(key, value);
  }

  protected setShared<K extends SharedKey>(
    key: K,
    value: SharedPool[K] | null,
  ): void {
    if (value !== null) this.rules.setShared(key, value);
  }

  protected setTier(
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

  protected setPoints(key: keyof MatchPoints, event: Event): void {
    const field = event.target as HTMLInputElement;
    const points = movePoints(this.value(), key, this.count(field.value));
    this.set('pointsWin', points.pointsWin);
    this.set('pointsDraw', points.pointsDraw);
    this.set('pointsLoss', points.pointsLoss);
    field.value = String(points[key]);
  }

  protected setApproval(
    key: 'tradesBy',
    approver: ApprovedBy | null | undefined,
  ): void {
    if (approver) this.extras.set(key, approver);
  }

  protected setDifferential(mode: SettingsValue['diffMode']): void {
    const custom = customTiebreakers(this.value());
    this.set('diffMode', mode);
    if (!custom) this.set('tiebreakers', usualTiebreakers(mode));
  }

  protected moveTiebreaker(index: number, step: -1 | 1): void {
    const order = [...this.value().tiebreakers];
    order.splice(index + step, 0, ...order.splice(index, 1));
    this.set('tiebreakers', order);
  }

  protected setList(list: unknown): void {
    this.store.useList(list as LabListId);
    this.save();
  }

  protected setPools(sample: PoolSample | null | undefined): void {
    if (!sample) return;
    const count = POOL_SAMPLES[sample];
    while (this.store.poolCount() < count) this.store.addPool();
    const pools = this.store.pools().slice(0, count);
    SAMPLE_TEAMS.forEach((team, index) =>
      this.store.assignTeam(team.applicationId, pools[index % count].id),
    );
    for (const pool of this.store.pools().slice(count))
      this.store.removePool(pool.id);
    this.store
      .pools()
      .forEach((pool, index) =>
        this.store.write(
          'name',
          count === 1 ? 'Draft Pool' : `Pool ${index + 1}`,
          pool.id,
        ),
      );
    this.rules.followAll();
    if (sample === 'sixteen')
      this.rules.setOwn(pools[2].id, 'orderProgression', 'linear');
    this.applyStage();
  }

  private applyStage(): void {
    const stage = this.stage();
    this.store.pools().forEach((pool, index) => {
      const drafting = stage === 'drafting' && index === 0;
      const status =
        stage === 'results'
          ? 'COMPLETED'
          : drafting
            ? 'IN_PROGRESS'
            : 'PRE_DRAFT';
      this.store.write('status', status, pool.id);
    });
    this.save();
  }

  protected save(): void {
    this.unlocked.set([]);
    this.saved.set(this.snapshot());
  }

  protected revert(): void {
    this.unlocked.set([]);
    const { value, pools, extras } = this.saved();
    this.extras.restore(extras);
    for (const key of changedKeys(value, this.value()))
      this.store.write(key, value[key]);
    for (const pool of pools) {
      const now = this.store.pools().find(({ id }) => id === pool.id);
      if (!now) continue;
      for (const key of changedKeys(pool, now))
        this.store.write(key, pool[key], pool.id);
    }
  }

  private snapshot(): Snapshot {
    return {
      value: this.store.draft(),
      pools: this.store.pools(),
      extras: this.extras.value(),
    };
  }
}
