import { Injectable, computed, inject } from '@angular/core';
import {
  DraftPoolValue,
  draftNotStarted,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { LabSettingsStore } from './lab-settings.store';
import { LabExtrasStore } from './lab-extras.store';
import { SHARED_KEYS, SharedKey, SharedPool, appliesTo } from './pool-rules';

@Injectable()
export class LabPoolsStore {
  private readonly store = inject(LabSettingsStore);
  private readonly extras = inject(LabExtrasStore);

  readonly shared = computed(() => this.extras.value().shared);
  readonly anyStarted = computed(() => this.store.pools().some(poolStarted));
  readonly allStarted = computed(() => this.store.pools().every(poolStarted));

  overrides(poolId: string): readonly SharedKey[] {
    return this.extras.value().overrides[poolId] ?? [];
  }

  visibleOverrides(pool: DraftPoolValue): SharedKey[] {
    const { clockMode } = this.store.draft();
    const own = this.overrides(pool.id);
    return SHARED_KEYS.filter(
      (key) => own.includes(key) && appliesTo(key, pool, clockMode),
    );
  }

  setShared<K extends SharedKey>(key: K, value: SharedPool[K]): void {
    this.extras.set('shared', { ...this.shared(), [key]: value });
    for (const pool of this.store.pools())
      if (!this.overrides(pool.id).includes(key))
        this.store.write(key, value, pool.id);
    this.stopWithoutDate();
  }

  setOwn<K extends SharedKey>(
    poolId: string,
    key: K,
    value: SharedPool[K],
  ): void {
    this.writeOverrides(poolId, [...new Set([...this.overrides(poolId), key])]);
    this.store.write(key, value, poolId);
    this.stopWithoutDate();
  }

  followShared(poolId: string, key: SharedKey): void {
    this.writeOverrides(
      poolId,
      this.overrides(poolId).filter((own) => own !== key),
    );
    this.store.write(key, this.shared()[key], poolId);
    this.stopWithoutDate();
  }

  followAll(): void {
    this.extras.set('overrides', {});
    for (const pool of this.store.pools())
      for (const key of SHARED_KEYS)
        this.store.write(key, this.shared()[key], pool.id);
  }

  private writeOverrides(poolId: string, keys: readonly SharedKey[]): void {
    this.extras.set('overrides', {
      ...this.extras.value().overrides,
      [poolId]: keys,
    });
  }

  private stopWithoutDate(): void {
    if (!this.store.pools().some((pool) => pool.draftStart))
      this.extras.set('autoStart', false);
  }
}

export function poolStarted(pool: DraftPoolValue): boolean {
  return !draftNotStarted(pool.status);
}
