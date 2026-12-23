import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DraftPoolValue } from '../settings-schema';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { PoolRulesRowComponent } from './pool-rules-row.component';

describe('PoolRulesRowComponent', () => {
  const addedPoolId = signal<string | null>(null);
  let fixture: ComponentFixture<PoolRulesRowComponent>;

  const pool = (id: string, name: string) =>
    ({ id, name, teams: [] }) as unknown as DraftPoolValue;
  const opened = () =>
    (
      fixture.componentInstance as unknown as {
        opened: { (): boolean; set(value: boolean): void };
      }
    ).opened;

  beforeEach(() => {
    addedPoolId.set(null);
    TestBed.configureTestingModule({
      providers: [
        { provide: TournamentSettingsStore, useValue: { addedPoolId } },
      ],
    });
    TestBed.overrideComponent(PoolRulesRowComponent, {
      set: { template: '', imports: [] },
    });
    fixture = TestBed.createComponent(PoolRulesRowComponent);
    fixture.componentRef.setInput('pool', pool('a', 'Kanto'));
  });

  it('stays open while its pool is edited or another pool is added', () => {
    expect(opened()()).toBe(false);
    opened().set(true);
    fixture.componentRef.setInput('pool', pool('a', 'Johto'));
    expect(opened()()).toBe(true);
    addedPoolId.set('b');
    expect(opened()()).toBe(true);
  });

  it('opens by itself when its pool was just added', () => {
    addedPoolId.set('a');
    expect(opened()()).toBe(true);
  });
});
