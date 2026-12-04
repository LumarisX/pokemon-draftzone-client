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

function details(overrides: Partial<PoolDetails> = {}): PoolDetails {
  return {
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
  let confirm: jest.Mock;
  let draftPokemon: jest.Mock;

  function emit(event: string, data: object): void {
    streams.get(event)?.next({ poolSlug: 'pool', ...data });
  }

  function setup(pool: PoolDetails = details()): void {
    TestBed.resetTestingModule();
    streams = new Map();
    show = jest.fn();
    confirm = jest.fn().mockResolvedValue(false);
    draftPokemon = jest.fn().mockReturnValue(of(pool));
    TestBed.configureTestingModule({
      imports: [LeagueDraftComponent],
      providers: [
        {
          provide: LeagueZoneService,
          useValue: {
            getPoolDetails: () => of(pool),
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
        { provide: DialogService, useValue: { confirm } },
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
        .map(({ round, pickNumber, picksAway }) => [round, pickNumber, picksAway]),
    ).toEqual([
      [0, 1, null],
      [1, 4, 2],
      [2, 5, 3],
    ]);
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

  it('keeps the queue changes when locking in fails', () => {
    setup(offTheClock());
    draftPokemon.mockReturnValue(throwError(() => new Error('nope')));
    component.queue(mon('pikachu'), 0);
    component.lockIn();
    expect(show).toHaveBeenCalledWith('Could not lock in your queue.', 'error');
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

  it('drops a queued choice another team takes first', () => {
    setup(offTheClock());
    component.queue(mon('charmander'), 0);
    emit('league.draft.added', {
      pick: { pokemon: mon('charmander') },
      team: { id: 'them', name: 'them', draft: [mon('charmander')] },
    });
    expect(component.selectedTeam()!.picks[0]).toEqual([]);
    expect(component.hasPendingChanges()).toBe(false);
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
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before leaving with queue changes', async () => {
    setup(offTheClock());
    component.queue(mon('charmander'), 0);
    await expect(component.canDeactivate()).resolves.toBe(false);
    expect(confirm).toHaveBeenCalled();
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
