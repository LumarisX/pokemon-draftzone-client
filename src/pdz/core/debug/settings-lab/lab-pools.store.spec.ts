import { TestBed } from '@angular/core/testing';
import { LabSettingsStore } from './lab-settings.store';
import { LabExtrasStore } from './lab-extras.store';
import { LabPoolsStore } from './lab-pools.store';
import { differencesText } from './pool-rules';

describe('LabPoolsStore', () => {
  let store: LabSettingsStore;
  let extras: LabExtrasStore;
  let rules: LabPoolsStore;
  const pool = (id: string) => store.pools().find((entry) => entry.id === id)!;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [LabExtrasStore, LabPoolsStore, LabSettingsStore],
    });
    store = TestBed.inject(LabSettingsStore);
    extras = TestBed.inject(LabExtrasStore);
    rules = TestBed.inject(LabPoolsStore);
    store.addPool();
    store.addPool();
  });

  it('gives a shared change to every pool that follows it', () => {
    rules.setOwn('pool-2', 'orderProgression', 'linear');
    rules.setShared('orderProgression', 'thuemorse');
    expect(store.pools().map((entry) => entry.orderProgression)).toEqual([
      'thuemorse',
      'linear',
      'thuemorse',
    ]);
  });

  it('goes back to the shared value', () => {
    rules.setOwn('pool-2', 'pickTimerMinutes', 60);
    rules.setShared('pickTimerMinutes', 480);
    rules.followShared('pool-2', 'pickTimerMinutes');
    expect(pool('pool-2').pickTimerMinutes).toBe(480);
    expect(rules.overrides('pool-2')).toEqual([]);
  });

  it('hides a pick order override when the pool takes no turns', () => {
    rules.setOwn('pool-2', 'orderProgression', 'linear');
    rules.setOwn('pool-2', 'sequentialTurns', false);
    expect(rules.visibleOverrides(pool('pool-2'))).toEqual(['sequentialTurns']);
  });

  it('turns automatic starts off once no pool has an opening time', () => {
    rules.setShared('draftStart', '2027-01-05T18:00');
    extras.set('autoStart', true);
    rules.setOwn('pool-2', 'draftStart', '2027-01-06T18:00');
    rules.setShared('draftStart', '');
    expect(extras.value().autoStart).toBe(true);
    rules.followShared('pool-2', 'draftStart');
    expect(extras.value().autoStart).toBe(false);
  });

  it('names up to two differences, then counts them', () => {
    rules.setOwn('pool-2', 'orderProgression', 'linear');
    expect(differencesText(['orderProgression'], pool('pool-2'))).toBe(
      'Linear order',
    );
    expect(
      differencesText(
        ['orderProgression', 'allowDuplicates', 'allowRemovals'],
        pool('pool-2'),
      ),
    ).toBe('3 different settings');
  });
});
