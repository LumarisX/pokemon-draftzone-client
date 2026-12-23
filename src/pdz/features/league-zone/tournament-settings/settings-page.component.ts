import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import {
  LEAGUE_ORGANIZERS_PATH,
  LEAGUE_ZONE_PATH,
} from '@pdz/core/route-paths';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import {
  PageSection,
  PageSectionsComponent,
} from '@pdz/shared/layout/page-sections/page-sections.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TabNavLinkComponent } from '@pdz/shared/layout/tab-nav/tab-nav-link.component';
import { TabNavComponent } from '@pdz/shared/layout/tab-nav/tab-nav.component';
import { DisclosureComponent } from '@pdz/shared/layout/disclosure/disclosure.component';
import { SaveBarComponent } from '@pdz/shared/feedback/save-bar/save-bar.component';
import { SettingsLockComponent } from './settings-lock.component';
import { SettingsNodeComponent } from './settings-node.component';
import {
  AnyNode,
  POOL_DEFAULTS,
  POOL_NODES,
  PoolNode,
  SETTINGS_SECTIONS,
  SectionLock,
  SettingsAnchor,
  SettingsNode,
  SettingsSectionId,
  TIER_LIST_GATE_REASON,
  draftNotStarted,
  nodeKeys,
  nodeVisible,
  nodesForSection,
  sectionById,
} from './settings-schema';
import {
  EMPTY_SETTINGS,
  TournamentSettingsStore,
} from './tournament-settings.store';

const HIDDEN_WHEN_COLLAPSED = new Set(['pool.name']);

type Block =
  | { kind: 'nodes'; section: SettingsSectionId }
  | { kind: 'pools' }
  | { kind: 'organizers' }
  | { kind: 'completion' }
  | { kind: 'delete' };

type NodeEntry = {
  node: SettingsNode;
  gated: boolean;
  heading: string | null;
};

function differs(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}

const BLOCKS: readonly Block[] = [
  { kind: 'nodes', section: 'general' },
  { kind: 'nodes', section: 'signup' },
  { kind: 'nodes', section: 'draft' },
  { kind: 'nodes', section: 'clock' },
  { kind: 'pools' },
  { kind: 'nodes', section: 'season' },
  { kind: 'nodes', section: 'standings' },
  { kind: 'nodes', section: 'notifications' },
  { kind: 'organizers' },
  { kind: 'completion' },
  { kind: 'delete' },
];

@Component({
  selector: 'pdz-settings-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    ButtonComponent,
    InputDirective,
    CardComponent,
    DisclosureComponent,
    EmptyStateComponent,
    IconComponent,
    PageComponent,
    PageHeaderComponent,
    PageSectionsComponent,
    SaveBarComponent,
    SettingsLockComponent,
    SettingsNodeComponent,
    SkeletonLayoutComponent,
    TabNavComponent,
    TabNavLinkComponent,
  ],
  templateUrl: './settings-page.component.html',
  styleUrl: './settings-page.component.scss',
})
export class SettingsPageComponent implements GuardsUnsavedChanges {
  protected readonly store = inject(TournamentSettingsStore);
  private readonly dialog = inject(DialogService);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private readonly league = inject(LeagueZoneService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private deleted = false;

  protected readonly organizersLink = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.league.leagueSlug(),
    LEAGUE_ORGANIZERS_PATH,
  ]);

  protected readonly blocks = computed(() =>
    BLOCKS.filter((block) => block.kind !== 'delete' || this.store.deletion()),
  );
  protected readonly gateReason = TIER_LIST_GATE_REASON;
  protected readonly deleting = signal(false);

  protected readonly sections = computed<PageSection[]>(() =>
    this.blocks().map((block) => ({
      id: this.anchor(block),
      label: this.label(block),
    })),
  );

  private readonly tierListAttached = computed(
    () => this.store.artifacts().tierList.name !== null,
  );

  private readonly visibleNodes = computed(() => {
    const value = this.store.draft();
    const attached = this.tierListAttached();
    const bySection = new Map<SettingsSectionId, NodeEntry[]>();
    for (const section of SETTINGS_SECTIONS) {
      bySection.set(
        section.id,
        nodesForSection(section.id)
          .filter((node) => nodeVisible(node as AnyNode, value))
          .map((node, index, list) => ({
            node,
            gated: node.requiresTierList === true && !attached,
            heading:
              node.group && node.group !== list[index - 1]?.group
                ? node.group
                : null,
          })),
      );
    }
    return bySection;
  });

  private readonly allPoolNodes = computed(() => {
    const pool = this.store.selectedPool();
    if (!pool) return [];
    const collapsed = this.store.collapsed();
    return POOL_NODES.filter((node) => {
      if (collapsed && HIDDEN_WHEN_COLLAPSED.has(node.id)) return false;
      return nodeVisible(node as AnyNode, pool, this.store.draft());
    });
  });

  protected readonly poolNodes = computed(() =>
    this.allPoolNodes().filter((node) => !node.advanced),
  );

  protected readonly poolAdvancedNodes = computed(() =>
    this.allPoolNodes().filter((node) => node.advanced),
  );

  private readonly advancedChoice = signal<
    Partial<Record<SettingsAnchor, boolean>>
  >({});

  private readonly customized = computed(() => {
    const value = this.store.draft() as unknown as Record<string, unknown>;
    const defaults = EMPTY_SETTINGS as unknown as Record<string, unknown>;
    const issues = new Set(this.store.errors().map((issue) => issue.nodeId));
    const anchors = new Set<SettingsAnchor>();
    for (const section of SETTINGS_SECTIONS) {
      const changed = this.advancedNodes(section.id).some(
        ({ node }) =>
          issues.has(node.id) ||
          nodeKeys(node as AnyNode).some((key) =>
            key === 'tiebreakers'
              ? this.store.tiebreakersCustomized()
              : differs(value[key], defaults[key]),
          ),
      );
      if (changed) anchors.add(section.id);
    }

    const pool = this.store.selectedPool() as unknown as Record<
      string,
      unknown
    > | null;
    const poolDefaults = POOL_DEFAULTS as Record<string, unknown>;
    if (
      pool &&
      this.poolAdvancedNodes().some(
        (node: PoolNode) =>
          issues.has(node.id) ||
          nodeKeys(node as AnyNode).some(
            (key) =>
              key in poolDefaults && differs(pool[key], poolDefaults[key]),
          ),
      )
    )
      anchors.add('pools');
    return anchors;
  });

  protected advancedOpen(anchor: SettingsAnchor): boolean {
    return this.advancedChoice()[anchor] ?? this.customized().has(anchor);
  }

  protected advancedChanged(anchor: SettingsAnchor): boolean {
    return this.customized().has(anchor);
  }

  protected setAdvanced(anchor: SettingsAnchor, open: boolean): void {
    this.advancedChoice.update((choice) => ({ ...choice, [anchor]: open }));
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => this.store.relock());
    effect(() => {
      const target = this.fragment();
      if (this.store.loading() || !target) return;
      setTimeout(() =>
        document
          .getElementById(target)
          ?.scrollIntoView({ block: 'start', behavior: 'auto' }),
      );
    });
  }

  protected anchor(block: Block): SettingsAnchor {
    return block.kind === 'nodes' ? block.section : block.kind;
  }

  protected label(block: Block): string {
    if (block.kind === 'pools')
      return this.store.collapsed() ? 'Draft Pool' : 'Draft Pools';
    if (block.kind === 'organizers') return 'Organizers';
    if (block.kind === 'completion') return 'Completion';
    if (block.kind === 'delete') return 'Delete Tournament';
    return sectionById(block.section).label;
  }

  protected nodes(section: SettingsSectionId): NodeEntry[] {
    return (this.visibleNodes().get(section) ?? []).filter(
      ({ node }) => !node.advanced,
    );
  }

  protected advancedNodes(section: SettingsSectionId): NodeEntry[] {
    return (this.visibleNodes().get(section) ?? []).filter(
      ({ node }) => node.advanced,
    );
  }

  protected lock(section: SettingsSectionId): SectionLock | null {
    return this.store.sectionLockFor(section);
  }

  protected async unlock(section: SettingsSectionId): Promise<void> {
    const spec = this.lock(section);
    if (!spec) return;
    const lead = this.unlockLead(section);
    const confirmed = await this.dialog.confirm(spec.unlockTitle, {
      message: lead ? `${lead} ${spec.unlockMessage}` : spec.unlockMessage,
      confirmLabel: 'Unlock',
      confirmColor: 'danger',
    });
    if (confirmed) this.store.unlock(section);
  }

  private unlockLead(section: SettingsSectionId): string | null {
    if (section === 'draft') {
      const drafted = this.store
        .pools()
        .filter((pool) => !draftNotStarted(pool.status))
        .reduce((sum, pool) => sum + pool.teams.length, 0);
      if (!drafted) return null;
      return drafted === 1
        ? '1 team has already drafted under these rules.'
        : `${drafted} teams have already drafted under these rules.`;
    }
    if (section === 'standings') {
      const played = this.store.artifacts().schedule.playedCount;
      if (!played) return null;
      return played === 1
        ? '1 result is already in the standings.'
        : `${played} results are already in the standings.`;
    }
    return null;
  }

  protected selectPool(poolId: string): void {
    this.store.selectedPoolId.set(poolId);
  }

  protected addPool(): void {
    this.store.addPool(this.store.nextPoolName()).subscribe();
  }

  protected async removePool(poolId: string): Promise<void> {
    const pool = this.store.pools().find((entry) => entry.id === poolId);
    if (!pool) return;
    const confirmed = await this.dialog.confirm(`Delete ${pool.name}?`, {
      message: pool.teams.length
        ? `Its ${pool.teams.length} ${pool.teams.length === 1 ? 'team goes' : 'teams go'} back to the unassigned list. Their rosters are not deleted.`
        : undefined,
      confirmLabel: 'Delete Pool',
      confirmColor: 'danger',
    });
    if (confirmed) this.store.removePool(poolId).subscribe();
  }

  protected save(): void {
    this.store.saveSettings().subscribe({ error: () => undefined });
  }

  protected revert(): void {
    this.store.revertSettings();
  }

  protected async deleteTournament(): Promise<void> {
    const name = this.store.saved().name;
    const confirmed = await this.dialog.confirm(`Delete ${name}?`, {
      message: 'Its sign-ups, pools and settings are deleted for good.',
      confirmLabel: 'Delete Tournament',
      confirmColor: 'danger',
      confirmPhrase: name,
    });
    const leagueSlug = this.league.leagueSlug();
    const tournamentSlug = this.league.tournamentSlug();
    if (!confirmed || !leagueSlug || !tournamentSlug) return;
    this.deleting.set(true);
    this.league
      .deleteTournament(leagueSlug, tournamentSlug)
      .subscribe({
        next: () => {
          this.deleted = true;
          this.router.navigate(['/', LEAGUE_ZONE_PATH, leagueSlug]);
        },
        error: (err) => {
          this.deleting.set(false);
          this.toast.error(
            apiErrorMessage(err, 'Could not delete the tournament.'),
          );
        },
      });
  }

  async canDeactivate(): Promise<boolean> {
    if (this.deleted || !this.store.settingsDirtyCount()) return true;
    const leave = await this.dialog.confirm('Leave without saving?', {
      message: 'Your changes to these settings will be lost.',
      confirmLabel: 'Discard Changes',
      confirmColor: 'danger',
    });
    if (leave) this.store.revertSettings();
    return leave;
  }
}
