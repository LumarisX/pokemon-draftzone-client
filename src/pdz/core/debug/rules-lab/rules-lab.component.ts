import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { SettingsNodeComponent } from '@pdz/features/league-zone/tournament-settings/settings-node.component';
import {
  AnyNode,
  POOL_NODES,
  SETTINGS_NODES,
  SettingsSectionId,
  TIER_LIST_GATE_REASON,
  nodeVisible,
  sectionById,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { TournamentSettingsStore } from '@pdz/features/league-zone/tournament-settings/tournament-settings.store';
import { TierListEditGate } from '@pdz/features/tier-lists/tier-list-edit-gate.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TabNavLinkComponent } from '@pdz/shared/layout/tab-nav/tab-nav-link.component';
import { TabNavComponent } from '@pdz/shared/layout/tab-nav/tab-nav.component';
import { rulesBlocks } from './rule-topics';
import { RulesBlocksComponent } from './rules-blocks.component';
import { SAMPLE_RULES } from './rules-lab.fixtures';
import { LabListId, RulesLabStore } from './rules-lab.store';

type LabPane = 'settings' | 'rules';

const NODES_ON_RULES: ReadonlySet<string> = new Set([
  'draft.tiers',
  'draft.roster',
  'draft.trades',
  'clock.mode',
  'clock.bank',
  'clock.timeout',
  'clock.penalty',
  'clock.pauses',
  'standings.points',
  'standings.tiebreakers',
  'standings.forfeits',
  'general.prizes',
]);

const POOL_NODES_ON_RULES: ReadonlySet<string> = new Set([
  'pool.name',
  'pool.order',
  'pool.timer',
  'pool.teams',
]);

const inMemoryDialogs = () => {
  const store = inject(RulesLabStore);
  return {
    open: () => {
      store.swapList();
      return { closed: Promise.resolve(undefined) };
    },
    confirm: () => Promise.resolve(true),
  };
};

@Component({
  selector: 'pdz-rules-lab',
  imports: [
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceDirective,
    IconComponent,
    NgTemplateOutlet,
    PageComponent,
    PageHeaderComponent,
    RulesBlocksComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SettingsNodeComponent,
    TabNavComponent,
    TabNavLinkComponent,
  ],
  templateUrl: './rules-lab.component.html',
  styleUrl: './rules-lab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    RulesLabStore,
    { provide: TournamentSettingsStore, useExisting: RulesLabStore },
    { provide: DialogService, useFactory: inMemoryDialogs },
    {
      provide: TierListEditGate,
      useValue: { copyForTournament: () => Promise.resolve(false) },
    },
  ],
})
export class RulesLabComponent {
  protected readonly store = inject(RulesLabStore);

  protected readonly gateReason = TIER_LIST_GATE_REASON;
  protected readonly written = signal(false);
  protected readonly pane = signal<LabPane>('settings');
  private readonly poolId = signal<string | null>(null);

  protected readonly beforePools = computed(() =>
    this.sections(['draft', 'clock']),
  );
  protected readonly afterPools = computed(() =>
    this.sections(['standings', 'general']),
  );

  protected readonly pool = computed(
    () =>
      this.store.pools().find((pool) => pool.id === this.poolId()) ??
      this.store.pools()[0],
  );

  protected readonly poolNodes = computed(() =>
    (POOL_NODES as readonly AnyNode[]).filter(
      (node) =>
        POOL_NODES_ON_RULES.has(node.id) &&
        (node.id !== 'pool.name' || this.store.poolCount() > 1) &&
        nodeVisible(node, this.pool(), this.store.draft()),
    ),
  );

  protected readonly blocks = computed(() =>
    rulesBlocks(this.written() ? SAMPLE_RULES : [], this.store.rulesSettings()),
  );

  protected setList(value: unknown): void {
    this.store.useList(value as LabListId);
  }

  protected setPane(value: unknown): void {
    this.pane.set(value as LabPane);
  }

  protected selectPool(id: string): void {
    this.poolId.set(id);
  }

  protected addPool(): void {
    this.poolId.set(this.store.addPool());
  }

  protected reset(): void {
    this.store.reset();
    this.written.set(false);
    this.poolId.set(null);
  }

  private sections(ids: SettingsSectionId[]) {
    const value = this.store.draft();
    const attached = this.store.list() !== 'none';
    return ids.map((id) => ({
      id,
      label: sectionById(id).label,
      nodes: SETTINGS_NODES.filter(
        (node) =>
          node.section === id &&
          NODES_ON_RULES.has(node.id) &&
          nodeVisible(node as AnyNode, value),
      ).map((node) => ({
        node,
        gated: !!node.requiresTierList && !attached,
      })),
    }));
  }
}
