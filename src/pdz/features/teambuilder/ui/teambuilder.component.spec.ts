import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { AuthService } from '@pdz/core/services/auth0.service';
import { LEAGUE_MATCHUP_PAGE } from '@pdz/features/drafts/matchup-overview/matchup-page.config';
import { MatchupService } from '@pdz/features/drafts/matchup-overview/matchup.service';
import { calcStat, createSet, getStatSystem } from '@pdz/sets';
import { of, throwError } from 'rxjs';
import type {
  CalcData,
  LearnsetMove,
  SpeciesBuildData,
  Team,
} from '../data/teambuilder.models';
import { TeambuilderService } from '../data/teambuilder.service';
import { MatchupStore } from '../state/matchup-store';
import { SetStatsComponent } from './set-stats.component';
import { TeambuilderComponent } from './teambuilder.component';

const GARCHOMP: SpeciesBuildData = {
  id: 'garchomp',
  name: 'Garchomp',
  abilities: ['Rough Skin'],
  items: [],
  types: ['Dragon', 'Ground'],
  baseStats: { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
  genders: ['M', 'F'],
  statSystem: 'evs',
  statRules: { ...getStatSystem('evs') },
};

const move = (
  id: string,
  name: string,
  type: string,
  basePower: number,
): LearnsetMove => ({
  id,
  name,
  type,
  category: 'Physical',
  basePower,
  accuracy: 100,
  pp: 10,
  desc: '',
  tags: [],
  isStab: false,
  strength: basePower / 10,
});
const MOVES = [
  move('earthquake', 'Earthquake', 'Ground', 100),
  move('ironhead', 'Iron Head', 'Steel', 80),
];

const pokemon = (id: string, name: string, types: string[]) => ({
  id,
  name,
  types,
  abilities: ['Rough Skin'],
  baseStats: GARCHOMP.baseStats,
  index: 0,
  bst: 600,
});
const MATCHUP = {
  details: { ruleset: 'Gen9 NatDex', level: 100 },
  summary: [
    {
      teamName: 'Mine',
      team: [pokemon('garchomp', 'Garchomp', ['Dragon', 'Ground'])],
    },
    {
      teamName: 'Theirs',
      team: [
        pokemon('heatran', 'Heatran', ['Fire', 'Steel']),
        pokemon('toxapex', 'Toxapex', ['Poison', 'Water']),
      ],
    },
  ],
  speedchart: { teams: [[], []], level: 100, modifiers: ['252'] },
};

const CALC_DATA: CalcData = {
  gen: 9,
  types: { Ground: { Fire: 2, Steel: 2, Poison: 2 }, Steel: {}, Dragon: {} },
  species: {
    garchomp: { name: 'Garchomp', weightkg: 95 },
    heatran: { name: 'Heatran', weightkg: 430 },
    toxapex: { name: 'Toxapex', weightkg: 14.5 },
  },
  megas: [
    {
      base: {
        id: 'garchomp',
        name: 'Garchomp',
        types: ['Dragon', 'Ground'],
        abilities: ['Sand Veil', 'Rough Skin'],
        baseStats: GARCHOMP.baseStats,
      },
      mega: {
        id: 'garchompmega',
        name: 'Garchomp-Mega',
        types: ['Dragon', 'Ground'],
        abilities: ['Sand Force'],
        baseStats: { ...GARCHOMP.baseStats, atk: 170, spe: 92 },
      },
    },
  ],
  moves: {},
  items: { garchompite: { name: 'Garchompite' } },
  abilities: {},
};

const SAVED: Team = {
  slug: 'abc123',
  name: '',
  ruleset: 'Gen9 NatDex',
  level: 100,
  context: { type: 'matchup', id: 'm1' },
  sets: [createSet({ id: 'garchomp', moves: ['earthquake'] })],
  issues: [],
};

describe('TeambuilderComponent', () => {
  let fixture: ComponentFixture<TeambuilderComponent>;
  let page: HTMLElement;
  let service: { [key: string]: jest.Mock };
  let loadFor: jest.Mock;
  let query: Record<string, string>;

  const settle = async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };
  const foes = () => [
    ...page.querySelectorAll<HTMLButtonElement>('.foes__row--foe'),
  ];
  const button = (label: string) =>
    [...page.querySelectorAll<HTMLButtonElement>('button')].find((item) =>
      item.textContent?.includes(label),
    )!;

  beforeEach(() => {
    localStorage.clear();
    query = {};
    service = {
      getCalcData: jest.fn(() => of(CALC_DATA)),
      listTeams: jest.fn(() => of([SAVED])),
      getSpecies: jest.fn(() => of(GARCHOMP)),
      getLearnset: jest.fn(() => of(MOVES)),
      saveTeam: jest.fn(() => of(SAVED)),
      createTeam: jest.fn(() => of(SAVED)),
    };
    loadFor = jest.fn(() => of(MATCHUP));
    TestBed.configureTestingModule({
      imports: [TeambuilderComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            data: of({ matchup: LEAGUE_MATCHUP_PAGE }),
            params: of({ matchupSlug: 'm1' }),
            snapshot: {
              get queryParamMap() {
                return convertToParamMap(query);
              },
            },
          },
        },
        { provide: AuthService, useValue: { isAuthenticated$: of(true) } },
        { provide: MatchupService, useValue: { loadFor } },
        { provide: TeambuilderService, useValue: service },
      ],
    });
  });

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(TeambuilderComponent);
    page = fixture.nativeElement;
    await settle();
    await settle();
  }

  it('opens the saved sets with a default set per opponent', async () => {
    await open();
    expect(service['listTeams']).toHaveBeenCalledWith('matchup', 'm1');
    expect(
      foes().map((row) => row.querySelector('.foes__name')?.textContent),
    ).toEqual(['Heatran', 'Toxapex']);
    expect(service['saveTeam']).not.toHaveBeenCalled();
  });

  it('opens on the Pokémon and opponent named in the link', async () => {
    query = { set: 'toxapex', foe: '1' };
    service['getSpecies']!.mockImplementation((id: string) =>
      of({ ...GARCHOMP, id }),
    );
    service['listTeams']!.mockReturnValue(
      of([{ ...SAVED, sets: [...SAVED.sets, createSet({ id: 'toxapex' })] }]),
    );
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    expect(builder.team.activeSet()?.id).toBe('toxapex');
    expect(builder.target()).toBe(1);
    expect(service['saveTeam']).not.toHaveBeenCalled();
  });

  it('ignores a link to a set or opponent that is gone', async () => {
    query = { set: 'pikachu', foe: '9' };
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    expect(builder.team.activeSet()?.id).toBe('garchomp');
    expect(builder.team.sets()).toHaveLength(1);
    expect(builder.target()).toBeNull();
  });

  it('shows damage in the moves only while an opponent is picked', async () => {
    await open();
    const moves = () => page.querySelector('pdz-set-moves')!.textContent!;
    expect(moves()).toContain('Strength');
    expect(moves()).not.toContain('%');

    foes()[0]!.click();
    await settle();
    expect(moves()).toContain('Against Heatran');
    expect(moves()).toMatch(/\d+%/);

    foes()[0]!.click();
    await settle();
    expect(moves()).not.toContain('%');
  });

  it('starts a drafted Mega with its stone and shows both formes', async () => {
    const [mine, theirs] = MATCHUP.summary;
    const mega = (id: string, name: string) => ({
      ...pokemon(id, name, ['Dragon', 'Ground']),
      abilities: ['Sand Force'],
      baseStats: CALC_DATA.megas[0]!.mega.baseStats,
    });
    const team = [mega('garchompmega', 'Garchomp-Mega')];
    loadFor.mockReturnValue(
      of({
        ...MATCHUP,
        summary: [
          { ...mine, team },
          { ...theirs, team },
        ],
      }),
    );
    service['getCalcData']!.mockReturnValue(
      of({
        ...CALC_DATA,
        species: {
          ...CALC_DATA.species,
          garchompmega: {
            name: 'Garchomp-Mega',
            weightkg: 95,
            requiredItem: 'garchompite',
          },
        },
      }),
    );
    service['listTeams']!.mockReturnValue(of([]));
    service['getSpecies']!.mockReturnValue(
      of({
        ...GARCHOMP,
        id: 'garchompmega',
        name: 'Garchomp-Mega',
        abilities: ['Sand Force'],
        item: 'Garchompite',
        baseStats: CALC_DATA.megas[0]!.mega.baseStats,
      }),
    );
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    const store = builder.team;
    builder.edit('garchompmega');
    expect(store.activeSet()).toMatchObject({
      item: 'garchompite',
      ability: 'sandveil',
    });
    expect(builder.foeSets()[0]!.item).toBe('garchompite');
    await settle();
    const ownRungs = () =>
      [
        ...page.querySelectorAll(
          '[data-side="active"] .speed__name, [data-side="mine"] .speed__name',
        ),
      ].map((name) => name.textContent);
    expect(ownRungs().sort()).toEqual(['Garchomp', 'Garchomp-Mega']);
    const fighter = () => builder.fighter(store.activeSet()!)!;
    expect(fighter()).toMatchObject({
      id: 'garchompmega',
      ability: 'sandforce',
    });
    const fast = store.activeStats()!.spe;

    store.evolved.set(false);
    expect(fighter()).toMatchObject({ id: 'garchomp', ability: 'sandveil' });
    expect(store.activeStats()!.spe).toBeGreaterThan(fast);

    store.evolved.set(true);
    store.updateActive((set) => ({ ...set, item: undefined }));
    expect(fighter().id).toBe('garchomp');
    await settle();
    expect(page.textContent).toContain('Needs Garchompite to Mega Evolve');

    const foe = builder.foeSets()[0]!;
    builder.updateFoe(0, () => builder.otherFoe(foe)!);
    expect(builder.rows()[0]!.name).toBe('Garchomp');
  });

  it('saves an edited opponent and flushes it before leaving', async () => {
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    const before = builder.rows()[1]!.take!.max;
    builder.updateFoe(1, (set) => ({ ...set, moves: ['ironhead'] }));
    expect(builder.rows()[1]!.take!.move.id).toBe('ironhead');
    expect(builder.rows()[1]!.take!.max).not.toBe(before);

    await expect(fixture.componentInstance.canDeactivate()).resolves.toBe(true);
    const payload = service['saveTeam'].mock.calls[0][1];
    expect(payload.opponentSets).toHaveLength(2);
    expect(payload.opponentSets[1].moves[0]).toBe('ironhead');
  });

  it('keeps two sets of the same opponent apart', async () => {
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    builder.addFoe('toxapex');
    expect(builder.target()).toBe(2);
    builder.updateFoe(2, (set) => ({ ...set, item: 'choicescarf' }));
    const speeds = builder.rows().map((row) => row.foeSpeed!);
    expect(speeds[2]).toBeGreaterThan(speeds[1]!);

    builder.removeFoe(1);
    expect(builder.target()).toBeNull();
    expect(builder.foeSets().map((set) => set.item)).toEqual([
      undefined,
      'choicescarf',
    ]);
  });

  it('compares two sets of one Pokémon and exports the one in use', async () => {
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    expect(page.querySelector('.variants')).toBeNull();

    builder.duplicate();
    builder.team.updateActive((set) => ({ ...set, item: 'choicescarf' }));
    await settle();
    const rows = () => [
      ...page.querySelectorAll<HTMLButtonElement>('.variants__row--pick'),
    ];
    expect(rows()).toHaveLength(2);
    expect(builder.variants()[1]!.tally!.outspeeds).toBeGreaterThanOrEqual(
      builder.variants()[0]!.tally!.outspeeds,
    );
    expect(page.querySelectorAll('.roster__row')).toHaveLength(1);
    expect(builder.exportText()).toContain('choicescarf');

    rows()[0]!.click();
    await settle();
    expect(builder.team.activeSet()?.item).toBeUndefined();
    expect(builder.baseline()?.item).toBe('choicescarf');
    expect(builder.exportText()).not.toContain('choicescarf');
  });

  it('adds an imported set beside the one already there', async () => {
    await open();
    const builder = fixture.debugElement.injector.get(MatchupStore);
    const text = 'Garchomp\nJolly Nature\n- Iron Head';
    expect(builder.importText(text)).toEqual([]);
    expect(builder.team.sets()).toHaveLength(2);
    expect(builder.team.activeSet()?.moves[0]).toBe('ironhead');
    builder.importText(text);
    expect(builder.team.sets()).toHaveLength(2);
  });

  it('offers another try when the sets do not load', async () => {
    service['listTeams'].mockReturnValueOnce(
      throwError(() => new Error('down')),
    );
    await open();
    expect(page.textContent).toContain('Teambuilder Did Not Load');
    button('Try Again').click();
    await settle();
    await settle();
    expect(foes()).toHaveLength(2);
  });

  it('still builds sets when the damage does not load', async () => {
    service['getCalcData'].mockReturnValueOnce(
      throwError(() => new Error('down')),
    );
    await open();
    expect(page.textContent).toContain('Damage Did Not Load');
    expect(foes()).toHaveLength(2);
    expect(page.textContent).not.toContain('%');

    button('Try Again').click();
    await settle();
    await settle();
    expect(page.textContent).not.toContain('Damage Did Not Load');
    expect(page.querySelector('.foes__row--foe')!.textContent).toContain('%');
  });

  it('offers another try when the matchup does not load', async () => {
    loadFor.mockReturnValueOnce(throwError(() => new Error('down')));
    await open();
    expect(page.textContent).toContain('Teambuilder Did Not Load');
    button('Try Again').click();
    await settle();
    await settle();
    expect(foes()).toHaveLength(2);
  });

  describe('stats', () => {
    const hp = (evs: number) =>
      calcStat('hp', GARCHOMP.baseStats.hp, 31, evs, 100);
    let stats: {
      toggleDivisor(divisor: number): void;
      setResidue(residue: -1 | 0 | 1): void;
      setPoints(stat: string, value: number): void;
      setTotal(stat: string, value: number): void;
      picked: { set(stat: string): void };
      rows(): {
        id: string;
        notches: number[];
        iv: number;
        track: {
          cells: number[];
          stops: number[];
          marks: number[];
          fromIvs: number;
          reach: number;
        };
        bar: Record<'bare' | 'ivs' | 'gained' | 'points', number>;
        points: number;
        value: number;
      }[];
    };
    const notches = () => stats.rows()[0]!.notches;

    beforeEach(async () => {
      await open();
      const widget = fixture.debugElement.query(
        By.directive(SetStatsComponent),
      ).componentInstance;
      stats = new Proxy(widget, {
        get: (target, key) => {
          fixture.detectChanges();
          const value = target[key];
          return key !== 'picked' && typeof value === 'function'
            ? value.bind(target)
            : value;
        },
      });
    });

    it('thins the HP notches as the divisor grows, keeping both ends', () => {
      expect(notches()).toHaveLength(64);
      for (const [divisor, count] of [
        [2, 33],
        [4, 17],
        [8, 10],
        [16, 6],
      ] as const) {
        stats.toggleDivisor(divisor);
        expect(notches()).toHaveLength(count);
        expect(notches()[0]).toBe(0);
        expect(notches().at(-1)).toBe(252);
        for (const points of notches().slice(1, -1)) {
          expect(hp(points) % divisor).toBe(1);
        }
      }
    });

    it.each([
      [0, 0],
      [-1, 15],
    ] as const)('matches a remainder of %s', (residue, left) => {
      stats.toggleDivisor(16);
      stats.setResidue(residue);
      for (const points of notches().slice(1, -1)) {
        expect(hp(points) % 16).toBe(left);
      }
    });

    it('snaps HP when a divisor is chosen', () => {
      stats.setPoints('hp', 60);
      stats.toggleDivisor(16);
      expect(stats.rows()[0]!.points).toBe(48);
    });

    it('lands on a notch and stays inside the cap', () => {
      stats.setPoints('atk', 6);
      stats.setPoints('hp', 999);
      const points = stats.rows().map((row) => row.points);
      expect(points[0]).toBe(252);
      expect(points[1]).toBe(4);
    });

    it('marks each total where the nature adds an extra stat', () => {
      const { team } = fixture.debugElement.injector.get(MatchupStore);
      const attack = () => stats.rows()[1]!.track;
      expect(attack().marks).toEqual([]);
      team.setNature('atk', 'spa');
      const { stops, marks } = attack();
      expect(marks.length).toBeGreaterThan(0);
      for (const [index, total] of stops.entries()) {
        if (index === 0) continue;
        const gain = total - stops[index - 1]!;
        expect(gain).toBe(marks.includes(total) ? 2 : 1);
      }
    });

    it('leaves out points that add nothing on a lowered stat', () => {
      const { team } = fixture.debugElement.injector.get(MatchupStore);
      team.setNature('spe', 'atk');
      const { stops, cells } = stats.rows()[1]!.track;
      for (const [index, total] of stops.entries()) {
        if (index > 0) expect(total).toBe(stops[index - 1]! + 1);
      }
      expect(cells.length).toBeLessThan(94);
    });

    it.each([100, 50])(
      'reaches every total at level %s, filling IVs before EVs',
      (level) => {
        const { team } = fixture.debugElement.injector.get(MatchupStore);
        team.updateActive((set) => ({ ...set, level }));
        team.setNature('spe', 'atk');
        for (const at of [0, 1, 2, 5]) {
          const { id, track } = stats.rows()[at]!;
          for (const total of track.stops) {
            stats.setTotal(id, total);
            const { value, iv, points } = stats.rows()[at]!;
            expect(value).toBe(total);
            if (points > 0) expect(iv).toBe(31);
          }
          stats.setTotal(id, track.stops[0]!);
          expect(stats.rows()[at]!.iv).toBe(0);
        }
      },
    );

    it('steps HP between matching values with the arrow keys', async () => {
      stats.picked.set('hp');
      stats.toggleDivisor(16);
      await settle();
      const track = page.querySelector('pdz-step-track')!;
      const press = () =>
        track.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowRight' }),
        );
      press();
      await settle();
      const first = stats.rows()[0]!;
      press();
      await settle();
      const second = stats.rows()[0]!;
      expect(first.value % 16).toBe(1);
      expect(second.value).toBe(first.value + 16);
    });

    it('keeps every HP step when no total matches the divisor', () => {
      stats.toggleDivisor(16);
      for (const residue of [-1, 0, 1] as const) {
        stats.setResidue(residue);
        const { marks, stops, cells } = stats.rows()[0]!.track;
        if (!marks.some((total) => total > stops[0]!))
          expect(stops).toHaveLength(cells.length + 1);
        else expect(stops.length).toBeLessThan(cells.length);
      }
    });

    it('adds the nature after the IVs and takes a drop from the base', () => {
      const { team } = fixture.debugElement.injector.get(MatchupStore);
      stats.setPoints('atk', 252);
      const before = stats.rows();
      team.setNature('spe', 'atk');
      const after = stats.rows();
      const change = (at: number) => after[at]!.value - before[at]!.value;
      for (const { bar, value } of after) {
        expect(bar.bare + bar.ivs + bar.gained + bar.points).toBe(value);
        expect(bar.ivs).toBe(31);
      }
      expect(change(1)).toBeLessThan(0);
      expect(after[1]!.bar).toEqual({
        ...before[1]!.bar,
        bare: before[1]!.bar.bare + change(1),
      });
      expect(change(5)).toBeGreaterThan(0);
      expect(after[5]!.bar).toEqual({
        ...before[5]!.bar,
        gained: change(5),
      });
    });

    it('shows no KO changes until an opponent is picked', () => {
      const builder = fixture.debugElement.injector.get(MatchupStore);
      expect(builder.koChangesFor('atk', [296, 359])).toEqual([]);
    });

    it('shows how far the points left can go', () => {
      stats.setPoints('hp', 252);
      stats.setPoints('atk', 252);
      const { track, value } = stats.rows()[5]!;
      expect(track.reach).toBe(value + 1);
    });

    it('drops EVs that buy nothing at level 50', async () => {
      fixture.debugElement.injector
        .get(MatchupStore)
        .team.updateActive((set) => ({ ...set, level: 50 }));
      expect(notches().slice(0, 4)).toEqual([0, 4, 12, 20]);
    });
  });
});
