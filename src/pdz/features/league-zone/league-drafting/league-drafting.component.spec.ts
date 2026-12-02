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
import { BehaviorSubject, Observable, Subject, of } from 'rxjs';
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

describe('LeagueDraftComponent', () => {
  let fixture: ComponentFixture<LeagueDraftComponent>;
  let component: LeagueDraftComponent;
  let streams: Map<string, Subject<unknown>>;
  let show: jest.Mock;

  function emit(event: string, data: object): void {
    streams.get(event)?.next({ poolSlug: 'pool', ...data });
  }

  function setup(pool: PoolDetails = details()): void {
    streams = new Map();
    show = jest.fn();
    TestBed.configureTestingModule({
      imports: [LeagueDraftComponent],
      providers: [
        {
          provide: LeagueZoneService,
          useValue: {
            getPoolDetails: () => of(pool),
            getLeagueInfo: () => of({ pools: [] }),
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

  it("keeps a queued choice when another team drafts", () => {
    setup();
    component.selectedPick.set(1);
    component.addChoice(mon('pikachu'));
    emit('league.draft.added', {
      pick: { pokemon: mon('bulbasaur') },
      team: { id: 'them', name: 'them', draft: [mon('bulbasaur')] },
      canDraftCounts: { me: 1 },
    });
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual(['pikachu']);
    expect(component.hasPendingChanges()).toBe(true);
    expect(show).not.toHaveBeenCalled();
  });

  it('keeps a removed queued choice removed when another team drafts', () => {
    setup();
    component.selectedPick.set(1);
    component.addChoice(mon('pikachu'));
    component.addChoice(mon('eevee'));
    component.deleteChoice(1, 0);
    emit('league.draft.added', {
      pick: { pokemon: mon('bulbasaur') },
      team: { id: 'them', name: 'them', draft: [mon('bulbasaur')] },
    });
    expect(idsIn(component.selectedTeam()!.picks[1])).toEqual(['eevee']);
  });

  it('drops a staged pick another team takes first', () => {
    setup();
    component.draftPokemon(mon('charmander'));
    emit('league.draft.added', {
      pick: { pokemon: mon('charmander') },
      team: { id: 'them', name: 'them', draft: [mon('charmander')] },
    });
    expect(component.selectedTeam()!.draft).toEqual([]);
    expect(component.hasPendingChanges()).toBe(false);
  });

  it('clears the pending mark once the staged pick lands', () => {
    setup();
    component.draftPokemon(mon('charmander'));
    expect([...component.pendingPokemonIds()]).toEqual(['charmander']);
    emit('league.draft.added', {
      pick: { pokemon: mon('charmander') },
      team: { id: 'me', name: 'me', draft: [mon('charmander')] },
    });
    expect(component.pendingPokemonIds().size).toBe(0);
    expect(component.hasPendingChanges()).toBe(false);
  });

  it('shifts an edited queue when the server picks for the team', () => {
    setup();
    component.selectedPick.set(1);
    component.addChoice(mon('pikachu'));
    emit('league.draft.added', {
      pick: { pokemon: mon('squirtle') },
      team: { id: 'me', name: 'me', draft: [mon('squirtle')] },
    });
    const selected = component.selectedTeam()!;
    expect(idsIn(selected.draft)).toEqual(['squirtle']);
    expect(idsIn(selected.picks[0])).toEqual(['pikachu']);
    expect(component.pendingPokemonIds().size).toBe(0);
  });

  it('resets a staged roster an organizer changes', () => {
    setup();
    component.draftPokemon(mon('charmander'));
    emit('league.draft.updated', {
      round: 0,
      pokemon: mon('mew'),
      team: { id: 'me', name: 'me', draft: [mon('mew')] },
    });
    expect(idsIn(component.selectedTeam()!.draft)).toEqual(['mew']);
    expect(component.hasPendingChanges()).toBe(false);
    expect(show).toHaveBeenCalledWith(
      'Your roster changed, so your unsaved picks were reset.',
      'warning',
    );
  });

  it('keeps the drafted list stable until picks change', () => {
    setup();
    const before = component.drafted();
    component.selectedPick.set(2);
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
