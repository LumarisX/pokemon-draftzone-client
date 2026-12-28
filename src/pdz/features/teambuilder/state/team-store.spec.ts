import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '@pdz/core/services/auth0.service';
import { createSet, getStatSystem, PokemonSet } from '@pdz/sets';
import { defer, of, Subject, throwError } from 'rxjs';
import type { SpeciesBuildData, Team } from '../data/teambuilder.models';
import { TeambuilderService } from '../data/teambuilder.service';
import { TeamStore } from './team-store';

const GARCHOMP: SpeciesBuildData = {
  id: 'garchomp',
  name: 'Garchomp',
  abilities: ['Rough Skin', 'Sand Veil'],
  items: [],
  types: ['Dragon', 'Ground'],
  baseStats: { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
  genders: ['M', 'F'],
  statSystem: 'evs',
  statRules: { ...getStatSystem('evs') },
};

const CHAMPIONS_GARCHOMP: SpeciesBuildData = {
  ...GARCHOMP,
  statSystem: 'statPoints',
  statRules: { ...getStatSystem('statPoints') },
};

function team(sets: PokemonSet[], slug = 'abc123'): Team {
  return {
    slug,
    name: '',
    ruleset: 'Gen9 NatDex',
    level: 100,
    context: { type: 'matchup', id: 'm1' },
    sets,
    issues: [],
  };
}

describe('TeamStore', () => {
  let service: jest.Mocked<TeambuilderService>;
  let store: TeamStore;
  let router: { url: string };
  let signedIn: boolean;

  beforeEach(() => {
    localStorage.clear();
    router = { url: '/leagues/pdbl' };
    signedIn = true;
    service = {
      getSpecies: jest.fn(),
      getLearnset: jest.fn(),
      listTeams: jest.fn().mockReturnValue(of([])),
      createTeam: jest
        .fn()
        .mockImplementation((payload) => of(team([...payload.sets]))),
      saveTeam: jest
        .fn()
        .mockImplementation((slug, payload) =>
          of(team([...payload.sets], slug)),
        ),
      deleteTeam: jest.fn().mockReturnValue(of({ deleted: true })),
    } as unknown as jest.Mocked<TeambuilderService>;

    TestBed.configureTestingModule({
      providers: [
        TeamStore,
        { provide: TeambuilderService, useValue: service },
        { provide: Router, useValue: router },
        {
          provide: AuthService,
          useValue: { isAuthenticated$: defer(() => of(signedIn)) },
        },
      ],
    });
    store = TestBed.inject(TeamStore);
  });

  describe('without saving', () => {
    async function buildsUnsaved() {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.addSet('garchomp');
      await store.flush();
      expect(store.sets()).toHaveLength(1);
      expect(store.status()).toBe('idle');
      expect(service.listTeams).not.toHaveBeenCalled();
      expect(service.createTeam).not.toHaveBeenCalled();
    }

    it('works signed out', async () => {
      signedIn = false;
      await buildsUnsaved();
    });

    it('keeps unsaved sets while the site stays open', async () => {
      signedIn = false;
      await buildsUnsaved();
      const fresh = TestBed.runInInjectionContext(() => new TeamStore());
      await fresh.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      expect(fresh.sets()).toHaveLength(1);
    });

    it('works in the demo', async () => {
      router.url = '/demo/leagues/mid-season/matchups/week-5-4/breakdown';
      await buildsUnsaved();
    });

    it('starts the demo matchup with a sample team', async () => {
      router.url = '/demo/leagues/mid-season/matchups/week-5-4/breakdown';
      await store.load({ type: 'matchup', id: 'week-5-4' }, 'Paldea Dex', 100);
      expect(store.used()).toHaveLength(6);
      expect(service.listTeams).not.toHaveBeenCalled();
    });

    it('never starts a real matchup with the sample team', async () => {
      signedIn = false;
      await store.load({ type: 'matchup', id: 'week-5-4' }, 'Paldea Dex', 100);
      expect(store.sets()).toHaveLength(0);
    });
  });

  describe('load', () => {
    it('adopts the first team returned for the context', async () => {
      service.listTeams.mockReturnValue(
        of([team([createSet({ id: 'garchomp' })])]),
      );

      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);

      expect(service.listTeams).toHaveBeenCalledWith('matchup', 'm1');
      expect(store.sets()).toHaveLength(1);
      expect(store.sets()[0].id).toBe('garchomp');
    });

    it('is idempotent for the same context', async () => {
      const context = { type: 'matchup' as const, id: 'm1' };

      await Promise.all([
        store.load(context, 'Gen9 NatDex', 100),
        store.load(context, 'Gen9 NatDex', 100),
      ]);
      await store.load(context, 'Gen9 NatDex', 100);

      expect(service.listTeams).toHaveBeenCalledTimes(1);
      expect(service.createTeam).not.toHaveBeenCalled();
    });

    it('reloads when the context changes', async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      await store.load({ type: 'matchup', id: 'm2' }, 'Gen9 NatDex', 100);

      expect(service.listTeams).toHaveBeenCalledTimes(2);
    });

    it('starts empty when the context has no team', async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);

      expect(store.sets()).toEqual([]);
      expect(store.activeIndex()).toBe(0);
    });
  });

  describe('legacy migration', () => {
    it('uploads a localStorage team and clears the key', async () => {
      localStorage.setItem(
        'matchup_teambuilder',
        JSON.stringify({
          m1: {
            team: [
              {
                id: 'garchomp',
                ability: 'Rough Skin',
                item: 'Choice Band',
                moves: ['Earthquake', 'Dragon Claw'],
                stats: { atk: { evs: 252, ivs: 31 } },
              },
            ],
          },
        }),
      );

      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);

      expect(service.createTeam).toHaveBeenCalledTimes(1);
      const uploaded = service.createTeam.mock.calls[0][0];
      expect(uploaded.context).toEqual({ type: 'matchup', id: 'm1' });
      expect(uploaded.sets[0]).toMatchObject({
        id: 'garchomp',
        ability: 'roughskin',
        item: 'choiceband',
      });
      expect(uploaded.sets[0].moves).toEqual([
        'earthquake',
        'dragonclaw',
        null,
        null,
      ]);
      expect(uploaded.sets[0].evs.atk).toBe(252);
      expect(localStorage.getItem('matchup_teambuilder')).toBeNull();
    });

    it('keeps the legacy key when the upload fails', async () => {
      localStorage.setItem(
        'matchup_teambuilder',
        JSON.stringify({ m1: { team: [{ id: 'garchomp' }] } }),
      );
      service.createTeam.mockReturnValue(
        throwError(() => new Error('offline')),
      );

      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);

      expect(localStorage.getItem('matchup_teambuilder')).not.toBeNull();
    });

    it('does nothing when there is no legacy team', async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);

      expect(service.createTeam).not.toHaveBeenCalled();
    });
  });

  describe('derived state', () => {
    beforeEach(async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.rememberSpecies(GARCHOMP);
      store.addSet('garchomp');
    });

    it('defaults the ability to the species first ability id', () => {
      expect(store.activeSet()?.ability).toBe('roughskin');
    });

    it('computes stats from the species base stats', () => {
      store.setNature('atk', 'spa');
      store.setPoints('atk', 252);

      expect(store.activeStats()?.atk).toBe(394);
      expect(store.activeStats()?.hp).toBe(357);
    });

    it('tracks spent and remaining points', () => {
      store.setPoints('atk', 252);
      store.setPoints('spe', 252);

      expect(store.spent()).toBe(504);
      expect(store.remaining()).toBe(6);
    });

    it('reports wasted EVs as they are spent', () => {
      store.setPoints('hp', 6);

      expect(store.wasted()).toBe(2);
      expect(store.activeIssues().map((issue) => issue.code)).toContain(
        'points.wasted',
      );
    });

    it('sets a stat by target value', () => {
      store.setTargetStat('spe', 300);

      expect(store.activeStats()!.spe).toBeGreaterThanOrEqual(300);
    });

    it('spends as many stat points as a target needs', () => {
      store.rememberSpecies(CHAMPIONS_GARCHOMP);
      store.setTargetStat('spe', 9999);

      expect(store.activeSet()?.sps.spe).toBe(32);
    });

    it('switches to the stat-point system when the species says so', () => {
      store.rememberSpecies(CHAMPIONS_GARCHOMP);

      expect(store.statRules().id).toBe('statPoints');
      expect(store.remaining()).toBe(66);

      store.setPoints('atk', 32);
      expect(store.activeSet()?.sps.atk).toBe(32);
      expect(store.activeSet()?.evs.atk).toBe(0);
      expect(store.activeStats()?.atk).toBe(359);
    });

    it('clamps points to the active system cap', () => {
      store.setPoints('atk', 999);
      expect(store.activeSet()?.evs.atk).toBe(252);

      store.rememberSpecies(CHAMPIONS_GARCHOMP);
      store.setPoints('def', 999);
      expect(store.activeSet()?.sps.def).toBe(32);
    });
  });

  describe('indexed operations', () => {
    beforeEach(async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.rememberSpecies(GARCHOMP);
      store.addSet('garchomp');
      store.addSet('garchomp');
    });

    it('computes stats for a set that is not active', () => {
      store.activeIndex.set(0);
      store.setTargetStatAt(1, 'spe', 300);

      expect(store.statsFor(1)!.spe).toBeGreaterThanOrEqual(300);
      expect(store.statsFor(0)!.spe).toBeLessThan(300);
      expect(store.activeIndex()).toBe(0);
    });

    it('reports the speed ceiling for a set', () => {
      expect(store.maxStatFor(0, 'spe')).toBe(303);

      store.setNatureAt(0, 'spe', 'atk');

      expect(store.maxStatFor(0, 'spe')).toBe(333);
    });

    it('returns null for a set with no species loaded', () => {
      store.addSet('dragonite');

      expect(store.statsFor(2)).toBeNull();
      expect(store.maxStatFor(2, 'spe')).toBeNull();
    });

    it('sets a nature on a non-active set', () => {
      store.setNatureAt(1, 'spe', 'atk');

      expect(store.sets()[1].nature).toBe('Timid');
      expect(store.sets()[0].nature).toBeUndefined();
    });
  });

  describe('moves', () => {
    beforeEach(async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.rememberSpecies(GARCHOMP);
      store.addSet('garchomp');
    });

    it('assigns a move to a slot', () => {
      store.toggleMove(0, 'earthquake');

      expect(store.activeSet()?.moves).toEqual([
        'earthquake',
        null,
        null,
        null,
      ]);
    });

    it('removes a move already on the set rather than duplicating it', () => {
      store.toggleMove(0, 'earthquake');
      store.toggleMove(2, 'earthquake');

      expect(store.activeSet()?.moves).toEqual([null, null, null, null]);
    });
  });

  describe('roster', () => {
    beforeEach(async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.rememberSpecies(GARCHOMP);
    });

    it('reports which species are already on the team', () => {
      expect(store.hasSpecies('garchomp')).toBe(false);
      store.addSet('garchomp');
      expect(store.hasSpecies('garchomp')).toBe(true);
    });

    it('moves the active index back when the last set is removed', () => {
      store.addSet('garchomp');
      store.addSet('dragonite');
      store.activeIndex.set(1);

      store.removeSet(1);

      expect(store.sets()).toHaveLength(1);
      expect(store.activeIndex()).toBe(0);
    });
  });

  describe('several sets of one Pokémon', () => {
    beforeEach(async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.addSet('garchomp', { item: 'leftovers' });
      store.addSet('dragonite');
      store.addSet('garchomp', { item: 'choicescarf' });
    });

    it('uses the first set until another is chosen', () => {
      expect(store.used()).toEqual([0, 1]);
      store.choose(2);
      expect(store.used()).toEqual([1, 2]);
      expect(store.activeSet()?.item).toBe('choicescarf');
    });

    it('keeps the choice right when an earlier set goes and comes back', () => {
      store.choose(2);
      store.choose(1);
      const removed = store.sets()[0]!;
      store.removeSet(0);
      expect(store.used()).toEqual([0, 1]);
      expect(store.activeSet()?.id).toBe('dragonite');

      store.insertSet(0, removed);
      expect(store.used()).toEqual([0, 1]);
      expect(store.activeSet()?.item).toBe('leftovers');
    });

    it('falls back to the other set when the chosen one is removed', () => {
      store.choose(2);
      store.removeSet(2);
      expect(store.activeSet()?.item).toBe('leftovers');
      expect(store.used()).toEqual([0, 1]);
    });

    it('saves and restores the choice', async () => {
      store.choose(2);
      await store.flush();
      const payload = service.createTeam.mock.calls[0]![0];
      expect(payload.chosenSets).toEqual([1, 2]);

      service.listTeams.mockReturnValue(
        of([{ ...team([...payload.sets]), chosenSets: payload.chosenSets }]),
      );
      await store.load({ type: 'matchup', id: 'm2' }, 'Gen9 NatDex', 100);
      expect(store.used()).toEqual([1, 2]);
    });
  });

  describe('sync', () => {
    beforeEach(async () => {
      await store.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);
      store.rememberSpecies(GARCHOMP);
    });

    it('creates on the first flush and updates by slug afterwards', async () => {
      store.addSet('garchomp');
      await store.flush();

      expect(service.createTeam).toHaveBeenCalledTimes(1);
      expect(store.status()).toBe('saved');

      store.setPoints('atk', 252);
      await store.flush();

      expect(service.saveTeam).toHaveBeenCalledWith(
        'abc123',
        expect.objectContaining({ ruleset: 'Gen9 NatDex' }),
      );
    });

    it('caches the write and flags an error when saving fails', async () => {
      store.addSet('garchomp');
      await store.flush();

      service.saveTeam.mockReturnValue(throwError(() => new Error('offline')));
      store.setPoints('atk', 252);
      await store.flush();

      expect(store.status()).toBe('error');
      const cached = JSON.parse(
        localStorage.getItem('pdz_teambuilder_pending') ?? '{}',
      );
      expect(cached['abc123'].payload.sets[0].evs.atk).toBe(252);
    });

    it('replays a cached write on the next load', async () => {
      const pending = createSet({ id: 'garchomp', evs: { atk: 252 } as never });
      localStorage.setItem(
        'pdz_teambuilder_pending',
        JSON.stringify({
          abc123: {
            slug: 'abc123',
            at: Date.now(),
            payload: {
              context: { type: 'matchup', id: 'm1' },
              name: '',
              ruleset: 'Gen9 NatDex',
              level: 100,
              sets: [pending],
            },
          },
        }),
      );
      service.listTeams.mockReturnValue(of([team([], 'abc123')]));

      const fresh = TestBed.runInInjectionContext(() => new TeamStore());
      await fresh.load({ type: 'matchup', id: 'm1' }, 'Gen9 NatDex', 100);

      expect(fresh.sets()).toHaveLength(1);
      expect(fresh.sets()[0].evs.atk).toBe(252);
    });

    it('sends opponent sets only once they have been edited', async () => {
      store.addSet('garchomp');
      await store.flush();
      expect(service.createTeam.mock.calls[0][0]).not.toHaveProperty(
        'opponentSets',
      );

      store.setFoes([createSet({ id: 'toxapex' })]);
      await store.flush();
      expect(service.saveTeam.mock.calls[0][1].opponentSets).toMatchObject([
        { id: 'toxapex' },
      ]);
    });

    it('restores opponent sets, keeping an emptied list empty', async () => {
      service.listTeams.mockReturnValue(
        of([{ ...team([]), opponentSets: [] }]),
      );
      await store.load({ type: 'matchup', id: 'm2' }, 'Gen9 NatDex', 100);
      expect(store.foes()).toEqual([]);

      service.listTeams.mockReturnValue(of([team([])]));
      await store.load({ type: 'matchup', id: 'm3' }, 'Gen9 NatDex', 100);
      expect(store.foes()).toBeNull();
    });

    it('creates one team when two saves overlap', async () => {
      const created = new Subject<Team>();
      service.createTeam.mockReturnValue(created);
      store.addSet('garchomp');
      const first = store.flush();
      const second = store.flush();
      await Promise.resolve();
      created.next(team([]));
      created.complete();
      await Promise.all([first, second]);

      expect(service.createTeam).toHaveBeenCalledTimes(1);
      expect(service.saveTeam).toHaveBeenCalledTimes(1);
    });

    it('knows when a failed first save would lose the sets', async () => {
      service.createTeam.mockReturnValue(throwError(() => new Error('down')));
      store.addSet('garchomp');
      await store.settle();
      expect(store.unsafe()).toBe(true);
    });

    it('can load again after a failure', async () => {
      const context = { type: 'matchup' as const, id: 'm4' };
      service.listTeams.mockReturnValueOnce(
        throwError(() => new Error('down')),
      );
      await expect(store.load(context, 'Gen9 NatDex', 100)).rejects.toThrow();
      await store.load(context, 'Gen9 NatDex', 100);
      expect(store.sets()).toEqual([]);
    });

    it('does not save before a context is loaded', async () => {
      const fresh = TestBed.runInInjectionContext(() => new TeamStore());

      await expect(fresh.flush()).resolves.toBeUndefined();
      expect(service.createTeam).not.toHaveBeenCalled();
      expect(service.saveTeam).not.toHaveBeenCalled();
    });
  });
});
