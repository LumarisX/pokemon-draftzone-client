import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ApiError } from '@pdz/core/services/api-error';
import { safeStorage } from '@pdz/core/utils/storage';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import { PlannerSyncService } from './planner-sync.service';
import { PlannerComponent } from './planner.component';
import { PlannerService } from './planner.service';
import { TournamentPlannerService } from './tournament-planner.service';

const KEY = 'plannerData';

const LIST = {
  name: 'Kanto Classic',
  format: 'VGC',
  ruleset: 'Paldea Dex',
  banned: [],
  tierList: [
    { name: 'S', cost: 18, pokemon: [{ id: 'garchomp', name: 'Garchomp' }] },
    { name: 'B', cost: 6, pokemon: [{ id: 'pelipper', name: 'Pelipper' }] },
  ],
};

const slot = (id: string, value: number | null = null) => ({
  id,
  value,
  tier: '',
  locked: false,
});

const plan = (extra: object = {}) => ({
  format: 'Singles',
  ruleset: 'Gen9 NatDex',
  draftName: 'Rain',
  min: 8,
  max: 10,
  system: 'points',
  totalPoints: 100,
  team: [slot('pelipper', 3), slot('torkoal', 9)],
  ...extra,
});

describe('PlannerComponent with a tier list', () => {
  let getTierListBySlug: jest.Mock;
  let getPlannerDetails: jest.Mock;
  let open: jest.Mock;
  let toastError: jest.Mock;

  beforeEach(() => {
    window.matchMedia = jest.fn().mockReturnValue({
      matches: true,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });
    getTierListBySlug = jest.fn().mockReturnValue(of(LIST));
    getPlannerDetails = jest.fn().mockReturnValue(EMPTY);
    open = jest.fn();
    toastError = jest.fn();
  });

  afterEach(() => safeStorage.remove(KEY));

  function create(
    plans: object[],
    query: Record<string, string> = {},
  ): PlannerComponent {
    if (plans.length) safeStorage.setJson(KEY, plans);
    TestBed.configureTestingModule({
      imports: [PlannerComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { data: {}, queryParamMap: convertToParamMap(query) },
          },
        },
        { provide: Router, useValue: { navigate: jest.fn() } },
        { provide: PlannerService, useValue: { getPlannerDetails } },
        { provide: TournamentPlannerService, useValue: {} },
        {
          provide: PlannerSyncService,
          useValue: {
            merged: new Subject<string>(),
            stateOf: () => 'local',
            push: jest.fn(),
          },
        },
        { provide: TierListService, useValue: { getTierListBySlug } },
        { provide: DialogService, useValue: { open } },
        { provide: ToastService, useValue: { error: toastError } },
      ],
    });
    TestBed.overrideComponent(PlannerComponent, {
      set: { template: '', imports: [] },
    });
    const component = TestBed.createComponent(PlannerComponent)
      .componentInstance;
    component.ngOnInit();
    return component;
  }

  const saved = () => safeStorage.getJson<Record<string, any>[]>(KEY)!;
  const values = (component: PlannerComponent) =>
    component.teamFormArray.controls
      .filter((control) => control.controls.pokemon.value)
      .map((control) => [
        control.controls.pokemon.value!.id,
        control.controls.tier.value,
        control.controls.value.value,
      ]);

  it('leaves a plan without a list alone', () => {
    const component = create([plan()]);

    expect(getTierListBySlug).not.toHaveBeenCalled();
    expect(component.pool()).toBeNull();
    expect(component.valuesFixed()).toBe(false);
    expect(values(component)).toEqual([
      ['pelipper', '', 3],
      ['torkoal', '', 9],
    ]);
  });

  it('takes format, ruleset, tiers and costs from the chosen list', async () => {
    const component = create([plan()]);
    open.mockReturnValue({
      closed: Promise.resolve({
        slug: 'kanto',
        name: LIST.name,
        format: LIST.format,
        ruleset: LIST.ruleset,
      }),
    });

    await component.chooseList();
    component.flushPendingSave();

    expect(component.draftFormGroup.controls.format.value).toBe('VGC');
    expect(component.draftFormGroup.controls.ruleset.value).toBe('Paldea Dex');
    expect(values(component)).toEqual([
      ['pelipper', 'B', 6],
      ['torkoal', '', null],
    ]);
    expect(component.pool()?.tiers.has('torkoal')).toBe(false);
    expect(getPlannerDetails).toHaveBeenLastCalledWith(
      ['pelipper', 'torkoal'],
      'VGC',
      'Paldea Dex',
      { tierList: 'kanto' },
    );
    expect(saved()[0]['tierList']).toEqual({
      slug: 'kanto',
      name: 'Kanto Classic',
    });
  });

  it('tells a new list which plan to come back to', async () => {
    const component = create([plan(), plan({ draftName: 'Sun: Two' })]);
    component.selectDraft(1);
    open.mockReturnValue({ closed: Promise.resolve(undefined) });

    await component.chooseList();

    expect(open.mock.lastCall[1].data.newList).toEqual({
      plan: '1:Sun: Two',
      format: 'Singles',
      ruleset: 'Gen9 NatDex',
    });
  });

  it('attaches a returning list to the plan it was made for', () => {
    const component = create([plan(), plan({ draftName: 'Sun: Two' })], {
      tierList: 'kanto',
      plan: '1:Sun: Two',
    });
    component.flushPendingSave();

    expect(component.selectedDraft()).toBe(1);
    expect(saved().map((entry) => [entry['draftName'], entry['tierList']?.slug])).toEqual([
      ['Rain', undefined],
      ['Sun: Two', 'kanto'],
    ]);
    expect(values(component)[0]).toEqual(['pelipper', 'B', 6]);
  });

  it('finds the plan by name when it moved, and never uses another one', () => {
    const moved = create([plan(), plan({ draftName: 'Sun' })], {
      tierList: 'kanto',
      plan: '0:Sun',
    });
    expect(moved.selectedDraft()).toBe(1);
    TestBed.resetTestingModule();

    const deleted = create([plan()], { tierList: 'kanto', plan: '0:Sun' });
    expect(deleted.draftSize).toBe(2);
    expect(deleted.draftArray.at(0).controls.tierList.value).toBeNull();
  });

  it('comes back to the same plan unchanged when no list was made', () => {
    const component = create([plan(), plan({ draftName: 'Sun' })], {
      plan: '1:Sun',
    });

    expect(component.selectedDraft()).toBe(1);
    expect(component.pool()).toBeNull();
    expect(getTierListBySlug).not.toHaveBeenCalled();
  });

  it('fills the cost of a Pokémon added later', () => {
    const component = create([
      plan({ tierList: { slug: 'kanto', name: 'Kanto Classic' } }),
    ]);

    component.addToTeam({ id: 'garchomp', name: 'Garchomp' });

    expect(values(component)).toContainEqual(['garchomp', 'S', 18]);
  });

  it('shows the tier list tab only while the plan has a list', () => {
    const component = create([
      plan({ tierList: { slug: 'kanto', name: '' }, totalPoints: 50 }),
      plan({ draftName: 'Sun' }),
    ]);
    component.setMainView('list');

    expect(component.mainView()).toBe('list');
    expect(component.listPlan()).toEqual({
      key: '//tier-lists/kanto',
      team: ['pelipper', 'torkoal'],
      maxCost: 14,
    });

    component.selectDraft(1);
    expect(component.mainView()).toBe('analysis');
    expect(component.listPlan()).toBeNull();
  });

  it('keeps the costs and frees the fields when the list is removed', () => {
    const component = create([plan({ tierList: { slug: 'kanto', name: '' } })]);

    component.removeList();
    component.flushPendingSave();

    expect(component.valuesFixed()).toBe(false);
    expect(values(component)[0]).toEqual(['pelipper', 'B', 6]);
    expect(component.draftFormGroup.controls.ruleset.value).toBe('Paldea Dex');
    expect(saved()[0]).not.toHaveProperty('tierList');
  });

  it('keeps saved costs editable when the list is gone', () => {
    getTierListBySlug.mockReturnValue(
      throwError(() => new ApiError({ status: 404, message: 'gone' } as never)),
    );
    const component = create([
      plan({ tierList: { slug: 'kanto', name: 'Kanto Classic' } }),
    ]);

    expect(component.listStatus()).toBe('unavailable');
    expect(component.valuesFixed()).toBe(false);
    expect(values(component)[0]).toEqual(['pelipper', '', 3]);
    expect(getPlannerDetails.mock.lastCall[3]).toBeNull();
  });

  it('loads again after a failure', () => {
    getTierListBySlug.mockReturnValueOnce(throwError(() => new Error('down')));
    const component = create([plan({ tierList: { slug: 'kanto', name: '' } })]);
    expect(component.listStatus()).toBe('failed');

    component.retryList();

    expect(component.listStatus()).toBe('ready');
  });

  it('starts a plan named after a list it was opened from', () => {
    const component = create([plan()], { tierList: 'kanto' });
    component.flushPendingSave();

    expect(component.selectedDraft()).toBe(1);
    expect(saved().map((entry) => entry['draftName'])).toEqual([
      'Rain',
      'Kanto Classic',
    ]);
  });

  it('reopens the plan that already uses the list', () => {
    const component = create(
      [plan(), plan({ draftName: 'Mine', tierList: { slug: 'kanto', name: '' } })],
      { tierList: 'kanto' },
    );

    expect(component.draftSize).toBe(2);
    expect(component.selectedDraft()).toBe(1);
  });

  it('never opens a tenth plan', () => {
    const nine = Array.from({ length: 9 }, (_, index) =>
      plan({ draftName: `Plan ${index}` }),
    );

    expect(create(nine, { tierList: 'kanto' }).draftSize).toBe(9);
    expect(toastError).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();

    const imported = JSON.stringify(plan({ draftName: 'Imported' }));
    expect(create(nine, { draft: imported }).draftSize).toBe(9);
    expect(toastError).toHaveBeenCalledTimes(2);
  });
});
