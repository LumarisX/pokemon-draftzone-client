import {
  ComponentFixture,
  TestBed,
  discardPeriodicTasks,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { LeagueNotificationService } from '@pdz/features/league-zone/league-notification.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import {
  BehaviorSubject,
  Observable,
  Subject,
  of,
  throwError,
} from 'rxjs';
import { LeagueDraftComponent } from './league-drafting.component';

type PoolDetails =
  ReturnType<LeagueZoneService['getPoolDetails']> extends Observable<infer T>
    ? T
    : never;

function mon(id: string, cost = 5): League.LeaguePokemon {
  return { id, name: id, tier: '1', cost };
}

function team(
  id: string,
  overrides: Partial<League.LeagueTeam> = {},
): League.LeagueTeam {
  return {
    id,
    slug: id,
    name: id,
    coach: `${id} coach`,
    draft: [],
    picks: [],
    isCoach: false,
    pointTotal: 0,
    ...overrides,
  };
}

function snakeSeats(teamCount: number, rounds: number): number[][] {
  const seats = Array.from({ length: teamCount }, (_, seat) => seat);
  return Array.from({ length: rounds }, (_, round) =>
    round % 2 === 1 ? [...seats].reverse() : seats,
  );
}

function details(overrides: Partial<PoolDetails> = {}): PoolDetails {
  return {
    roundSeats: snakeSeats(
      overrides.teams?.length ?? 2,
      overrides.rounds ?? 3,
    ),
    leagueName: 'League',
    poolName: 'Pool',
    teamOrder: ['me', 'them'],
    useRandomSeeding: false,
    rounds: 3,
    minDraftCount: 0,
    tierRequirements: [],
    points: 0,
    teams: [
      team('them'),
      team('me', { isCoach: true, picks: [[], [], []] }),
    ],
    orderProgression: 'snake',
    sequentialTurns: true,
    picksVisibleTo: 'everyone',
    allowDuplicates: false,
    picksBlind: false,
    canSeeAllPicks: true,
    allowRemovals: false,
    status: 'IN_PROGRESS',
    noTimer: false,
    skipTime: new Date(),
    currentPick: { round: 0, position: 0 },
    canDraft: ['me'],
    canDraftCounts: { me: 1 },
    logo: '',
    ...overrides,
  };
}

function offTheClock(): PoolDetails {
  return details({
    currentPick: { round: 0, position: 1 },
    canDraft: [],
    canDraftCounts: {},
  });
}

describe('LeagueDraftComponent', () => {
  let fixture: ComponentFixture<LeagueDraftComponent>;
  let component: LeagueDraftComponent;
  let streams: Map<string, Subject<unknown>>;
  let show: jest.Mock;
  let choose: jest.Mock;
  let draftPokemon: jest.Mock;
  let getPoolDetails: jest.Mock;

  function emit(event: string, data: object): void {
    streams.get(event)?.next({ poolSlug: 'pool', ...data });
  }

  function setup(pool: PoolDetails = details()): void {
    TestBed.resetTestingModule();
    streams = new Map();
    show = jest.fn();
    choose = jest.fn().mockResolvedValue(null);
    draftPokemon = jest.fn().mockReturnValue(of(pool));
    getPoolDetails = jest.fn(() => of(pool));
    TestBed.configureTestingModule({
      imports: [LeagueDraftComponent],
      providers: [
        {
          provide: LeagueZoneService,
          useValue: {
            getPoolDetails,
            getLeagueInfo: () => of({ pools: [] }),
            draftPokemon,
            poolSlug: () => 'pool',
            leagueSlug: () => 'league',
            tournamentSlug: () => 'tournament',
          },
        },
        {
          provide: EventStreamService,
          useValue: {
            on: (event: string) => {
              const subject = new Subject<unknown>();
              streams.set(event, subject);
              return subject.asObservable();
            },
            reconnected: () => new Subject<void>(),
          },
        },
        { provide: LeagueNotificationService, useValue: { show } },
        { provide: DialogService, useValue: { choose } },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: new BehaviorSubject(
              convertToParamMap({ poolSlug: 'pool' }),
            ),
          },
        },
      ],
    });
    TestBed.overrideComponent(LeagueDraftComponent, {
      set: { template: '', imports: [] },
    });
    fixture = TestBed.createComponent(LeagueDraftComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it("opens on the viewer's own team", () => {
    setup();
    expect(component.selectedTeam()?.id).toBe('me');
  });

  it('offers Draft on the clock and Queue off it', () => {
    setup();
    expect(component.pickMode()).toBe('draft');
    expect(component.pickPanel()?.label).toBe('Draft');
    setup(offTheClock());
    expect(component.pickMode()).toBe('queue');
  });

  it('offers Draft for picks to make up once the draft is complete', () => {
    setup(
      details({
        status: 'COMPLETED',
        currentPick: { round: 3, position: 0 },
        canDraftCounts: { me: 2 },
      }),
    );
    expect(component.pickMode()).toBe('draft');
    expect(component.myOwedPicks()).toBe(2);
    setup(details({ status: 'COMPLETED', canDraftCounts: {} }));
    expect(component.pickMode()).toBeNull();
  });

  it('picks up owed picks when the draft completes live', () => {
    setup(offTheClock());
    emit('league.draft.completed', { canDraftCounts: { me: 1 } });
    expect(component.isCompleted()).toBe(true);
    expect(component.pickMode()).toBe('draft');
  });

  it('names the slots Team 1 and Team 2 until the order is drawn', () => {
    setup(
      details({
        status: 'PRE_DRAFT',
        useRandomSeeding: true,
        teamOrder: [],
        orderDrawnAt: null,
      }),
    );
    expect(component.settings().orderHidden).toBe(true);
    expect(component.pickRounds()[0].map((slot) => slot.team.name)).toEqual([
      'Team 1',
      'Team 2',
    ]);
    expect(component.pickRounds()[1].map((slot) => slot.team.name)).toEqual([
      'Team 2',
      'Team 1',
    ]);
  });

  it('shows the drawn order and who drew it', () => {
    setup(
      details({
        status: 'PRE_DRAFT',
        useRandomSeeding: true,
        orderDrawnAt: '2026-12-01T00:00:00Z',
      }),
    );
    expect(component.pickRounds()[0].map((slot) => slot.team.id)).toEqual([
      'me',
      'them',
    ]);
    expect(component.settings().orderBadge).toBe('Drawn by DraftZone');
    setup(
      details({
        status: 'PRE_DRAFT',
        useRandomSeeding: false,
        orderDrawnAt: '2026-12-01T00:00:00Z',
      }),
    );
    expect(component.settings().orderBadge).toBe('Edited by Organizer');
  });

  it('reloads the board when the order is revealed live', () => {
    setup(details({ status: 'PRE_DRAFT', useRandomSeeding: true, teamOrder: [] }));
    const calls = getPoolDetails.mock.calls.length;
    emit('league.draft.order', {});
    expect(getPoolDetails.mock.calls.length).toBe(calls + 1);
  });

  it('offers nothing while viewing another team', async () => {
    setup(offTheClock());
    await component.viewTeam(component.teams()[0]);
    expect(component.pickMode()).toBeNull();
    expect(component.pickPanel()).toBeNull();
  });

  it('drafts at once', () => {
    setup();
    component.draft(mon('pikachu'));
    expect(draftPokemon).toHaveBeenCalledWith('me', {
      add: [{ pokemonId: 'pikachu', addons: undefined }],
    });
    expect(component.hasPendingChanges()).toBe(false);
  });

  it('lists each upcoming pick with its place in the order', () => {
    setup(offTheClock());
    expect(
      component
        .queueOptions()
        .map(({ round, picksAway }) => [round, picksAway]),
    ).toEqual([
      [0, null],
      [1, 2],
      [2, 3],
    ]);
  });

  it('splits the roster into drafted rounds and the rounds still to come', () => {
    setup(
      details({
        teams: [
          team('them'),
          team('me', {
            isCoach: true,
            draft: [mon('squirtle')],
            picks: [[], []],
          }),
        ],
        currentPick: { round: 1, position: 0 },
        canDraft: [],
        canDraftCounts: {},
      }),
    );
    const { done, upcoming } = component.roster();
    expect(done).toEqual([
      { kind: 'drafted', round: 0, pokemon: expect.objectContaining({ id: 'squirtle' }) },
    ]);
    expect(upcoming.map(({ round, slot }) => [round, slot])).toEqual([
      [1, 0],
      [2, 1],
    ]);
  });

  it('marks the rounds past the minimum roster as optional', () => {
    setup({ ...offTheClock(), minDraftCount: 2 });
    expect(component.roster().upcoming.map((row) => row.optional)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('shows hidden picks as hidden rounds with no queue', () => {
    setup(
      details({
        teams: [
          team('them', { picksHidden: true, pickCount: 2 }),
          team('me', { isCoach: true, picks: [[], [], []] }),
        ],
      }),
    );
    component.selectTeam(component.teams()[0]);
    const { done, upcoming } = component.roster();
    expect(done.map((row) => row.kind)).toEqual(['hidden', 'hidden']);
    expect(upcoming.map((row) => row.slot)).toEqual([null]);
  });

  it('totals the points with every first choice', () => {
    setup({ ...offTheClock(), points: 50 });
    expect(component.plannedPoints()).toBeNull();
    component.queue(mon('pikachu', 10), 0);
    component.queue(mon('eevee', 7), 0);
    component.queue(mon('mew', 20), 2);
    expect(component.plannedPoints()).toBe(30);
  });

  it('queues into the chosen pick, after any choices already there', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('eevee'), 1);
    component.queue(mon('eevee'), 1);
    expect(draftPokemon).not.toHaveBeenCalled();
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual([
      'pikachu',
      'eevee',
    ]);
    expect([...component.changedSlots()]).toEqual([1]);
  });

  it('unqueues one choice from one pick', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('pikachu'), 2);
    component.unqueue('pikachu', 1);
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual([]);
    expect(idsIn(component.selectedTeam()!.picks[2])).toEqual(['pikachu']);
  });

  it('reorders choices within a pick', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('eevee'), 1);
    component.moveChoice(1, 1, 1, 0);
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual([
      'eevee',
      'pikachu',
    ]);
  });

  it('moves a choice to another pick', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('eevee'), 2);
    component.moveChoice(1, 0, 2, 0);
    const picks = component.selectedTeam()!.picks;
    expect(idsIn(picks[1])).toEqual([]);
    expect(idsIn(picks[2])).toEqual(['pikachu', 'eevee']);
  });

  it('refuses to move a choice into a pick that already has it', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('pikachu'), 2);
    component.moveChoice(1, 0, 2, 0);
    const picks = component.selectedTeam()!.picks;
    expect(idsIn(picks[1])).toEqual(['pikachu']);
    expect(idsIn(picks[2])).toEqual(['pikachu']);
  });

  it('clears the mark when an edit returns to the locked-in queue', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 0);
    component.deleteChoice(0, 0);
    expect(component.hasPendingChanges()).toBe(false);
  });

  it('locks in the whole queue', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.lockIn();
    expect(draftPokemon).toHaveBeenCalledWith('me', {
      picks: [[], [{ pokemonId: 'pikachu', addons: undefined }], []],
    });
    expect(component.hasPendingChanges()).toBe(false);
  });

  it('locks in one pick and keeps the other edits', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('eevee'), 2);
    component.lockIn(1);
    expect(draftPokemon).toHaveBeenCalledWith('me', {
      picks: [[], [{ pokemonId: 'pikachu', addons: undefined }], []],
    });
    expect(component.changedSlots().has(2)).toBe(true);
  });

  function lockedQueue(picks: League.LeaguePokemon[][]): PoolDetails {
    const pool = offTheClock();
    return {
      ...pool,
      teams: [team('them'), team('me', { isCoach: true, picks })],
    };
  }

  it('unlocks a round and keeps its choices to lock in again', () => {
    setup(lockedQueue([[mon('pikachu')], [mon('eevee')], []]));
    draftPokemon.mockReturnValue(of(lockedQueue([[], [mon('eevee')], []])));
    component.unlock(0);
    expect(draftPokemon).toHaveBeenCalledWith('me', {
      picks: [[], [{ pokemonId: 'eevee', addons: undefined }], []],
    });
    expect(idsIn(component.selectedTeam()!.picks[0])).toEqual(['pikachu']);
    expect([...component.changedSlots()]).toEqual([0]);
  });

  it('clears a locked round at once when its last choice is removed', () => {
    setup(lockedQueue([[mon('pikachu')], [mon('eevee')], []]));
    draftPokemon.mockReturnValue(of(lockedQueue([[], [mon('eevee')], []])));
    component.deleteChoice(0, 0);
    expect(draftPokemon).toHaveBeenCalledWith('me', {
      picks: [[], [{ pokemonId: 'eevee', addons: undefined }], []],
    });
    expect(component.hasPendingChanges()).toBe(false);
  });

  it('keeps the queue changes when locking in fails', () => {
    setup(offTheClock());
    draftPokemon.mockReturnValue(throwError(() => new Error('nope')));
    component.queue(mon('pikachu'), 0);
    component.lockIn();
    expect(show).toHaveBeenCalledWith(
      'Could not lock in your auto-picks.',
      'error',
    );
    expect(component.hasPendingChanges()).toBe(true);
  });

  it('keeps a queued choice when another team drafts', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    emit('league.draft.added', {
      pick: { pokemon: mon('bulbasaur') },
      team: { id: 'them', name: 'them', draft: [mon('bulbasaur')] },
    });
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual(['pikachu']);
    expect(component.hasPendingChanges()).toBe(true);
    expect(show).not.toHaveBeenCalled();
  });

  it('keeps a removed choice removed when another team drafts', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    component.queue(mon('eevee'), 1);
    component.deleteChoice(1, 0);
    emit('league.draft.added', {
      pick: { pokemon: mon('bulbasaur') },
      team: { id: 'them', name: 'them', draft: [mon('bulbasaur')] },
    });
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual(['eevee']);
  });

  it('keeps a sniped choice in the queue and marks it taken', () => {
    setup(offTheClock());
    component.queue(mon('charmander'), 0);
    emit('league.draft.added', {
      pick: { pokemon: mon('charmander') },
      team: { id: 'them', name: 'them', draft: [mon('charmander')] },
    });
    const [choice] = component.selectedTeam()!.picks[0];
    expect(choice.id).toBe('charmander');
    expect(component.choiceBlock(choice)).toBe('taken');
  });

  it('marks a choice the team can no longer afford', () => {
    setup({ ...offTheClock(), points: 20 });
    component.queue(mon('mew', 25), 0);
    component.queue(mon('eevee', 7), 0);
    const [mew, eevee] = component.selectedTeam()!.picks[0];
    expect(component.choiceBlock(mew)).toBe('points');
    expect(component.choiceBlock(eevee)).toBeNull();
    expect(component.leadChoice([mew, eevee])).toBe(1);
    expect(component.plannedPoints()).toBe(7);
  });

  it('shifts an edited queue when the server picks for the team', () => {
    setup(offTheClock());
    component.queue(mon('pikachu'), 1);
    emit('league.draft.added', {
      pick: { pokemon: mon('squirtle') },
      team: { id: 'me', name: 'me', draft: [mon('squirtle')] },
    });
    const selected = component.selectedTeam()!;
    expect(idsIn(selected.draft)).toEqual(['squirtle']);
    expect(idsIn(selected.picks[0])).toEqual(['pikachu']);
    expect(component.hasPendingChanges()).toBe(true);
  });

  it('warns when the turn is close', () => {
    setup(offTheClock());
    expect(component.turnIsClose()).toBe(true);
    setup(
      details({
        teamOrder: ['me', 'a', 'b', 'c'],
        teams: [
          team('a'),
          team('b'),
          team('c'),
          team('me', { isCoach: true, picks: [[], [], []] }),
        ],
        currentPick: { round: 0, position: 1 },
        canDraft: [],
        canDraftCounts: {},
      }),
    );
    expect(component.turnIsClose()).toBe(false);
  });

  it('leaves freely with nothing unsaved', () => {
    setup();
    expect(component.canDeactivate()).toBe(true);
    expect(choose).not.toHaveBeenCalled();
  });

  it('stays when leaving is dismissed', async () => {
    setup(offTheClock());
    component.queue(mon('charmander'), 0);
    await expect(component.canDeactivate()).resolves.toBe(false);
    expect(choose).toHaveBeenCalled();
    expect(component.hasPendingChanges()).toBe(true);
  });

  it('locks everything in when leaving', async () => {
    setup(offTheClock());
    choose.mockResolvedValue('lock');
    component.queue(mon('charmander'), 0);
    await expect(component.canDeactivate()).resolves.toBe(true);
    expect(draftPokemon).toHaveBeenCalledWith('me', {
      picks: [[{ pokemonId: 'charmander', addons: undefined }], [], []],
    });
  });

  it('stays when locking in on the way out fails', async () => {
    setup(offTheClock());
    choose.mockResolvedValue('lock');
    draftPokemon.mockReturnValue(throwError(() => new Error('nope')));
    component.queue(mon('charmander'), 0);
    await expect(component.canDeactivate()).resolves.toBe(false);
  });

  it('discards everything when leaving', async () => {
    setup(offTheClock());
    choose.mockResolvedValue('discard');
    component.queue(mon('charmander'), 0);
    await expect(component.canDeactivate()).resolves.toBe(true);
    expect(component.hasPendingChanges()).toBe(false);
    expect(draftPokemon).not.toHaveBeenCalled();
  });

  it('keeps queue changes when switching teams is declined', async () => {
    setup(offTheClock());
    component.queue(mon('charmander'), 0);
    await component.viewTeam(component.teams()[0]);
    expect(component.selectedTeam()?.id).toBe('me');
    expect(component.hasPendingChanges()).toBe(true);
  });

  it('counts the picks until the viewer is up', () => {
    setup(details({ currentPick: { round: 0, position: 1 } }));
    expect(component.picksUntilMine()).toBe(2);
  });

  it('keeps the drafted list stable while the queue changes', () => {
    setup(offTheClock());
    const before = component.drafted();
    component.queue(mon('pikachu'), 2);
    expect(component.drafted()).toBe(before);
  });

  it('reminds the coach on the clock at half time', fakeAsync(() => {
    setup(
      details({
        currentPick: {
          round: 0,
          position: 0,
          skipTime: new Date(Date.now() + 60_000),
          turnLength: 60,
        },
      }),
    );
    tick(29_000);
    expect(show).not.toHaveBeenCalled();
    tick(1_000);
    expect(show).toHaveBeenCalledWith(
      expect.stringContaining('halfway'),
      'warning',
    );
    discardPeriodicTasks();
  }));

  it('does not remind anyone else', fakeAsync(() => {
    setup(
      details({
        currentPick: {
          round: 0,
          position: 1,
          skipTime: new Date(Date.now() + 60_000),
          turnLength: 60,
        },
      }),
    );
    tick(40_000);
    expect(show).not.toHaveBeenCalled();
    discardPeriodicTasks();
  }));
});

function idsIn(pokemon: League.LeaguePokemon[] | undefined): string[] {
  return (pokemon ?? []).map((entry) => entry.id);
}
