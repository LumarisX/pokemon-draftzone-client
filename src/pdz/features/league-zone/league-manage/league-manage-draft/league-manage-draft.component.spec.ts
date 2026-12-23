import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, EMPTY } from 'rxjs';
import { By } from '@angular/platform-browser';

import { LeagueManageDraftComponent } from './league-manage-draft.component';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { PoolDetails, LeagueManageService } from '../league-manage.service';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import { LeagueNotificationService } from '@pdz/features/league-zone/league-notification.service';
import { EventStreamService } from '@pdz/core/services/event-stream.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';

function makeTeam(id: string, name: string): League.LeagueTeam {
  return {
    id,
    slug: `${id}-slug`,
    name,
    coach: `${name} coach`,
    draft: [],
    picks: [],
    isCoach: false,
    pointTotal: 0,
  };
}

const teams = [makeTeam('t1', 'Team One'), makeTeam('t2', 'Team Two')];

function makeDetails(overrides: Partial<PoolDetails> = {}): PoolDetails {
  return {
    leagueName: 'League',
    poolName: 'Draft',
    teamOrder: ['t1', 't2'],
    useRandomSeeding: true,
    channelId: undefined,
    rounds: 3,
    roundSeats: [
      [0, 1],
      [1, 0],
      [0, 1],
    ],
    minDraftCount: 0,
    tierRequirements: [],
    points: 0,
    teams,
    orderProgression: 'snake',
    sequentialTurns: true,
    picksVisibleTo: 'everyone',
    allowDuplicates: false,
    picksBlind: false,
    canSeeAllPicks: true,
    allowRemovals: false,
    status: 'IN_PROGRESS',
    noTimer: false,
    skipTime: new Date(Date.now() + 60000),
    currentPick: { round: 0, position: 0 },
    canDraft: [],
    canDraftCounts: {},
    logo: '',
    ...overrides,
  };
}

describe('LeagueManageDraftComponent', () => {
  let component: LeagueManageDraftComponent;
  let fixture: ComponentFixture<LeagueManageDraftComponent>;
  let drawDraftOrder: jest.Mock;
  let confirm: jest.Mock;

  async function setup(details: PoolDetails) {
    drawDraftOrder = jest.fn(() =>
      of({ ...details, teamOrder: ['t2', 't1'], orderDrawnAt: '2026-12-07T00:00:00Z' }),
    );
    confirm = jest.fn().mockResolvedValue(true);
    await TestBed.configureTestingModule({
      imports: [LeagueManageDraftComponent],
      providers: [
        provideRouter([]),
        {
          provide: LeagueZoneService,
          useValue: {
            getPoolDetails: () => of(details),
            poolSlug: () => 'draft-1',
            leagueSlug: () => 'league-1',
            tournamentSlug: () => 'tournament-1',
            getLeagueInfo: () =>
              of({ pools: [{ name: 'Draft', poolSlug: 'draft-1' }] }),
          },
        },
        {
          provide: LeagueManageService,
          useValue: {
            setDraftState: () => of({}),
            setNoTimer: () => of({}),
            skipCurrentPick: () => of({}),
            drawDraftOrder,
          },
        },
        { provide: DialogService, useValue: { confirm } },
        {
          provide: TierListService,
          useValue: { getTierList: () => of({ tierList: [] }) },
        },
        {
          provide: LeagueNotificationService,
          useValue: {
            show: () => {},
            dismiss: () => {},
            notifications$: EMPTY,
          },
        },
        {
          provide: EventStreamService,
          useValue: { on: () => EMPTY, reconnected: () => EMPTY },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LeagueManageDraftComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  function statusDetailText(): string {
    return (
      fixture.debugElement.query(By.css('.manage-draft__clock'))
        ?.nativeElement as HTMLElement | undefined
    )?.textContent ?? '';
  }

  function statusBadgeText(): string {
    return (
      fixture.debugElement.query(By.css('.manage-draft__status'))
        .nativeElement as HTMLElement
    ).textContent ?? '';
  }

  it('should create', async () => {
    await setup(makeDetails());
    expect(component).toBeTruthy();
  });

  function hiddenPool(): PoolDetails {
    return makeDetails({
      status: 'PRE_DRAFT',
      useRandomSeeding: true,
      teamOrder: [],
      orderDrawnAt: null,
    });
  }

  function text(selector: string): string[] {
    return fixture.debugElement
      .queryAll(By.css(selector))
      .map((element) => (element.nativeElement as HTMLElement).textContent?.trim() ?? '');
  }

  it('lists teams without slots and offers Reveal Now until the order is drawn', async () => {
    await setup(hiddenPool());
    expect(text('.order__position')).toEqual([]);
    expect(text('button').some((label) => label.endsWith('Reveal Now'))).toBe(true);
    expect(text('.panel__note').join(' ')).toContain('Drawn at random when the draft starts');
  });

  it('reveals the order once the organizer confirms', async () => {
    await setup(hiddenPool());
    await component.revealOrder();
    fixture.detectChanges();
    expect(confirm).toHaveBeenCalled();
    expect(drawDraftOrder).toHaveBeenCalled();
    expect(component.orderBadge()).toBe('Drawn by DraftZone');
    expect(text('.order__position')).toEqual(['1', '2']);
    expect(text('.order__team')).toEqual(['Team Two', 'Team One']);
  });

  it('keeps the order hidden when the reveal is cancelled', async () => {
    await setup(hiddenPool());
    confirm.mockResolvedValue(false);
    await component.revealOrder();
    expect(drawDraftOrder).not.toHaveBeenCalled();
  });

  it('shows a live countdown that ticks down every second while a pick is on the clock', async () => {
    await setup(
      makeDetails({
        currentPick: {
          round: 0,
          position: 0,
          skipTime: new Date(Date.now() + 5000),
        },
      }),
    );

    expect(statusDetailText()).toContain('Team One is on the clock');
    expect(statusDetailText()).toMatch(/\d+s left/);

    const firstReading = component.pickTimeDisplay();

    await wait(1100);
    fixture.detectChanges();

    expect(component.pickTimeDisplay()).not.toBe(firstReading);
  });

  it('shows "timer disabled" instead of a countdown when noTimer is on', async () => {
    await setup(
      makeDetails({
        noTimer: true,
        currentPick: { round: 0, position: 0, skipTime: undefined },
      }),
    );

    expect(statusDetailText()).toContain('timer disabled');
    expect(component.pickTimeDisplay()).toBeNull();
  });

  it('drops the timer switch when the tournament has no timer', async () => {
    await setup(makeDetails({ noTimer: true, clockMode: 'none' }));

    expect(
      fixture.nativeElement.querySelector('[aria-label="Pick timer"]'),
    ).toBeNull();
  });

  it('says a team is out of time while the draft waits for it', async () => {
    await setup(
      makeDetails({
        currentPick: {
          round: 0,
          position: 0,
          skipTime: new Date(Date.now() - 1000),
        },
      }),
    );

    expect(statusDetailText()).toContain('out of time');
  });

  it('shows a paused message and no countdown when the draft is paused', async () => {
    await setup(
      makeDetails({
        status: 'PAUSED',
        currentPick: { round: 0, position: 0, skipTime: undefined },
      }),
    );

    expect(statusBadgeText()).toContain('Paused');
    expect(statusDetailText()).toContain('Clock is stopped');
  });

  it('shows "Draft complete" once the draft finishes', async () => {
    await setup(
      makeDetails({
        status: 'COMPLETED',
        currentPick: { round: 0, position: 0, skipTime: undefined },
      }),
    );

    expect(statusBadgeText()).toContain('Draft complete');
  });

  describe('pick editor taken list', () => {
    const pikachu = { id: 'pikachu', name: 'Pikachu' } as League.LeaguePokemon;
    const eevee = { id: 'eevee', name: 'Eevee' } as League.LeaguePokemon;
    const drafted = [
      { ...teams[0], draft: [pikachu] },
      { ...teams[1], draft: [eevee] },
    ];

    function turnFor(teamIndex: number) {
      return component.rounds()[1].turns.find(
        (turn) => turn.team.id === drafted[teamIndex].id,
      )!;
    }

    it('offers nothing another team holds when duplicates are off', async () => {
      await setup(makeDetails({ teams: drafted }));

      expect(component.takenIdsFor(turnFor(1)).sort()).toEqual([
        'eevee',
        'pikachu',
      ]);
    });

    it('only withholds the team’s own picks when duplicates are allowed', async () => {
      await setup(makeDetails({ teams: drafted, allowDuplicates: true }));

      expect(component.takenIdsFor(turnFor(1))).toEqual(['eevee']);
    });
  });
});
