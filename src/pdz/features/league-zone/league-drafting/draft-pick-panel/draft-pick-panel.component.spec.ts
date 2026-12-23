import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  DRAFT_PICKER,
  DraftPickMode,
  QueueOption,
} from '@pdz/features/league-zone/league-drafting/draft-picker';
import { PickCandidate } from '@pdz/features/tier-lists/tier-list/tier-list.component';
import { DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { DraftPickPanelComponent } from './draft-pick-panel.component';

function candidate(overrides: Partial<PickCandidate> = {}): PickCandidate {
  return {
    id: 'garchomp',
    name: 'Garchomp',
    types: ['Dragon', 'Ground'],
    tier: '1',
    cost: 15,
    teraCost: 18,
    unavailable: false,
    ...overrides,
  };
}

describe('DraftPickPanelComponent', () => {
  let fixture: ComponentFixture<DraftPickPanelComponent>;
  let component: DraftPickPanelComponent;
  let picker: {
    pickMode: ReturnType<typeof signal<DraftPickMode>>;
    queueOptions: ReturnType<typeof signal<QueueOption[]>>;
    pointsLeft: ReturnType<typeof signal<number | null>>;
    budgetEnforced: ReturnType<typeof signal<boolean>>;
    takenIds: ReturnType<typeof signal<ReadonlySet<string>>>;
    isSubmitting: ReturnType<typeof signal<boolean>>;
    draft: jest.Mock;
    queue: jest.Mock;
    unqueue: jest.Mock;
  };
  let close: jest.Mock;

  function setup(input: PickCandidate = candidate()): void {
    picker = {
      pickMode: signal<DraftPickMode>('queue'),
      queueOptions: signal<QueueOption[]>([
        { slot: 0, round: 4, picksAway: 3, optional: false, choices: [] },
        {
          slot: 1,
          round: 5,
          picksAway: 6,
          optional: true,
          choices: [{ id: 'garchomp', name: 'Garchomp', tier: '1', cost: 15 }],
        },
      ]),
      pointsLeft: signal<number | null>(20),
      budgetEnforced: signal(true),
      takenIds: signal<ReadonlySet<string>>(new Set()),
      isSubmitting: signal(false),
      draft: jest.fn(),
      queue: jest.fn(),
      unqueue: jest.fn(),
    };
    close = jest.fn();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [DraftPickPanelComponent],
      providers: [
        { provide: DRAFT_PICKER, useValue: picker },
        { provide: DialogRef, useValue: { close } },
      ],
    });
    TestBed.overrideComponent(DraftPickPanelComponent, {
      set: { template: '', imports: [] },
    });
    fixture = TestBed.createComponent(DraftPickPanelComponent);
    fixture.componentRef.setInput('candidate', input);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('drafts at the tier cost and closes', () => {
    setup();
    component.draft();
    expect(picker.draft).toHaveBeenCalledWith({
      id: 'garchomp',
      name: 'Garchomp',
      tier: '1',
      cost: 15,
      types: ['Dragon', 'Ground'],
      addons: undefined,
    });
    expect(close).toHaveBeenCalled();
  });

  it('uses the captain cost when Tera Captain is on', () => {
    setup();
    component.asCaptain.set(true);
    component.queue(0);
    expect(picker.queue).toHaveBeenCalledWith(
      expect.objectContaining({ cost: 18, addons: ['Tera Captain'] }),
      0,
    );
  });

  it('marks the picks this Pokémon is already queued for', () => {
    setup();
    expect(component.rows().map((row) => row.queuedAt)).toEqual([-1, 0]);
    component.unqueue(1);
    expect(picker.unqueue).toHaveBeenCalledWith('garchomp', 1);
  });

  it('shows the points left after the pick', () => {
    setup();
    expect(component.pointsAfter()).toBe(5);
    component.asCaptain.set(true);
    expect(component.pointsAfter()).toBe(2);
  });

  it('refuses a pick that is already over budget', () => {
    setup(candidate({ cost: 25 }));
    expect(component.blocked()).toBe(true);
    component.queue(0);
    component.draft();
    expect(picker.queue).not.toHaveBeenCalled();
    expect(picker.draft).not.toHaveBeenCalled();
  });

  it('allows a pick over a budget that is not enforced, and still counts it', () => {
    setup(candidate({ cost: 25 }));
    picker.budgetEnforced.set(false);
    expect(component.pointsAfter()).toBe(-5);
    expect(component.blocked()).toBe(false);
    component.draft();
    expect(picker.draft).toHaveBeenCalled();
  });

  it('drafts from a tier with no cost for free', () => {
    setup(candidate({ cost: undefined }));
    expect(component.pointsAfter()).toBe(20);
    component.draft();
    expect(picker.draft).toHaveBeenCalledWith(
      expect.objectContaining({ cost: 0 }),
    );
  });

  it('treats a Pokémon drafted while open as taken', () => {
    setup();
    expect(component.taken()).toBe(false);
    picker.takenIds.set(new Set(['garchomp']));
    expect(component.taken()).toBe(true);
  });
});
