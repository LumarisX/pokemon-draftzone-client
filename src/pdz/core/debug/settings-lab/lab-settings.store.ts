import { Injectable, computed, signal } from '@angular/core';
import {
  ArtifactState,
  DraftPoolValue,
  LockFacts,
  SettingsValue,
  SignUpValue,
  poolErrors,
  settingsErrors,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { TournamentSettingsStore } from '@pdz/features/league-zone/tournament-settings/tournament-settings.store';
import { EMPTY, Observable } from 'rxjs';
import {
  NO_TIER_LIST,
  SAMPLE_LISTS,
  SAMPLE_SETTINGS,
  SAMPLE_TEAMS,
  SampleListId,
  samplePool,
} from './lab-fixtures';

type UsedByLiveParts = Pick<
  TournamentSettingsStore,
  | 'artifacts'
  | 'assignTeam'
  | 'dirtyKeys'
  | 'discordLink'
  | 'draft'
  | 'errorFor'
  | 'isUnlocked'
  | 'lockFacts'
  | 'poolCount'
  | 'pools'
  | 'poolTeams'
  | 'read'
  | 'refreshTierList'
  | 'renumberPool'
  | 'tiebreakersCustomized'
  | 'unassigned'
  | 'write'
>;

export type LabListId = SampleListId | 'none';

const presetFor = (list: LabListId): Partial<SettingsValue> =>
  list === 'none' ? { tierRequirements: [] } : SAMPLE_LISTS[list].preset;

const startingPools = () => [
  samplePool(
    'pool-1',
    'Draft Pool',
    SAMPLE_TEAMS.map((team) => team.applicationId),
  ),
];

@Injectable()
export class LabSettingsStore implements UsedByLiveParts {
  private readonly value = signal<SettingsValue>({
    ...SAMPLE_SETTINGS,
    ...presetFor('points'),
  });
  private readonly poolValues = signal<DraftPoolValue[]>(startingPools());
  private readonly changed = signal<(keyof SettingsValue)[]>([]);
  private poolNumber = 1;

  readonly list = signal<LabListId>('points');

  readonly draft = this.value.asReadonly();
  readonly pools = this.poolValues.asReadonly();
  readonly dirtyKeys = this.changed;
  readonly poolCount = computed(() => this.pools().length);
  readonly tiebreakersCustomized = signal(false).asReadonly();
  readonly discordLink = signal(null).asReadonly();
  readonly lockFacts = signal<LockFacts>({
    draftStarted: false,
    resultsIn: false,
  });

  private readonly sampleList = computed(() => {
    const list = this.list();
    return list === 'none' ? null : SAMPLE_LISTS[list];
  });

  readonly artifacts = computed<ArtifactState>(() => {
    const list = this.sampleList();
    return {
      tierList: list
        ? {
            name: list.name,
            slug: null,
            format: list.format,
            ruleset: list.ruleset,
            pokemonCount: list.tiers.flatMap((tier) => tier.pokemon).length,
            tiers: list.tiers.map(({ id, name, cost }) => ({
              id,
              name,
              cost,
              color: 'neutral',
            })),
            source: 'custom',
          }
        : NO_TIER_LIST,
      schedule: {
        stageCount: 0,
        roundCount: 0,
        matchupCount: 0,
        playedCount: 0,
      },
      rules: { sectionCount: 0, wordCount: 0 },
    };
  });

  readonly unassigned = computed(() => {
    const placed = new Set(this.pools().flatMap((pool) => pool.teams));
    return SAMPLE_TEAMS.filter((team) => !placed.has(team.applicationId));
  });

  private readonly errors = computed(() => [
    ...settingsErrors(this.draft()),
    ...this.pools().flatMap((pool) => poolErrors(pool)),
  ]);

  read<T>(key: string, poolId?: string | null): T {
    const bag = poolId
      ? this.pools().find((pool) => pool.id === poolId)
      : this.draft();
    return (bag as unknown as Record<string, T>)?.[key];
  }

  write(key: string, value: unknown, poolId?: string | null): void {
    if (poolId) {
      this.patchPool(poolId, { [key]: value });
      return;
    }
    this.value.update((current) => ({ ...current, [key]: value }));
    this.changed.update((keys) => [
      ...new Set([...keys, key as keyof SettingsValue]),
    ]);
  }

  errorFor(nodeId: string, poolId: string | null = null): string | null {
    return (
      this.errors().find(
        (error) => error.nodeId === nodeId && error.poolId === poolId,
      )?.message ?? null
    );
  }

  isUnlocked(): boolean {
    return false;
  }

  refreshTierList(): Observable<void> {
    return EMPTY;
  }

  useList(list: LabListId): void {
    this.list.set(list);
    this.value.update((value) => ({ ...value, ...presetFor(list) }));
  }

  swapList(): void {
    this.useList(this.list() === 'points' ? 'tiers' : 'points');
  }

  reset(): void {
    this.value.set(SAMPLE_SETTINGS);
    this.changed.set([]);
    this.poolNumber = 1;
    this.poolValues.set(startingPools());
    this.useList('points');
  }

  addPool(): string {
    const id = `pool-${++this.poolNumber}`;
    this.poolValues.update((pools) => [
      ...pools,
      samplePool(id, `Pool ${this.poolNumber}`),
    ]);
    return id;
  }

  removePool(poolId: string): void {
    this.poolValues.update((pools) =>
      pools.filter((pool) => pool.id !== poolId),
    );
  }

  poolTeams(poolId: string): SignUpValue[] {
    const ids = this.pools().find((pool) => pool.id === poolId)?.teams ?? [];
    return ids.flatMap(
      (id) => SAMPLE_TEAMS.find((team) => team.applicationId === id) ?? [],
    );
  }

  renumberPool(poolId: string, from: number, to: number): void {
    const teams = [...this.read<string[]>('teams', poolId)];
    teams.splice(to, 0, ...teams.splice(from, 1));
    this.patchPool(poolId, { teams });
  }

  assignTeam(teamId: string, toPoolId: string | null): void {
    this.poolValues.update((pools) =>
      pools.map((pool) => {
        const teams = pool.teams.filter((id) => id !== teamId);
        return {
          ...pool,
          teams: pool.id === toPoolId ? [...teams, teamId] : teams,
        };
      }),
    );
  }

  private patchPool(poolId: string, patch: Partial<DraftPoolValue>): void {
    this.poolValues.update((pools) =>
      pools.map((pool) => (pool.id === poolId ? { ...pool, ...patch } : pool)),
    );
  }
}
