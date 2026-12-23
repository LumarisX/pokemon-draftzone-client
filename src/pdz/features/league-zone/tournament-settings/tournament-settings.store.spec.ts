import { TestBed } from '@angular/core/testing';
import { Subject, firstValueFrom, of, throwError } from 'rxjs';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import {
  DiscordSettingsResponse,
  LeagueManageService,
} from '../league-manage/league-manage.service';
import { LeagueZoneService } from '../league-zone.service';
import { TournamentSettingsStore } from './tournament-settings.store';

const LINKED: DiscordSettingsResponse = {
  guildId: '111111111111111111',
  guildName: 'Kanto League',
  linkedAt: '2026-09-23T00:00:00.000Z',
  coachRoleId: '222222222222222222',
  signUpChannelId: '333333333333333333',
  resultsChannelId: '444444444444444444',
};

const TARGETS = {
  channels: [
    {
      id: '333333333333333333',
      name: 'sign-ups',
      category: 'League',
      canPost: true,
    },
  ],
  roles: [{ id: '222222222222222222', name: 'Coach', blocked: null }],
};

function settingsWith(discordSettings?: DiscordSettingsResponse) {
  return {
    name: 'Spring Cup',
    forfeit: { gameDiff: 0, pokemonDiff: 0 },
    diffMode: 'pokemon' as const,
    tierListId: '',
    draftCount: { min: 1, max: 6 },
    tierRequirements: [],
    discordSettings,
  };
}

describe('TournamentSettingsStore Discord link', () => {
  let discordMembers: Subject<{
    members: { applicationId: string; hasRole: boolean }[] | null;
  }>;
  let store: TournamentSettingsStore;
  let manage: {
    getTournamentSettings: jest.Mock;
    unlinkDiscord: jest.Mock;
    getDiscordTargets: jest.Mock;
    getSchedule: jest.Mock;
    getTrades: jest.Mock;
  };

  beforeEach(() => {
    discordMembers = new Subject();
    manage = {
      getTournamentSettings: jest.fn(() => of(settingsWith(LINKED))),
      unlinkDiscord: jest.fn(() => of({ message: 'Discord server unlinked.' })),
      getDiscordTargets: jest.fn(() => of(TARGETS)),
      getSchedule: jest.fn(() => throwError(() => new Error('none'))),
      getTrades: jest.fn(() => throwError(() => new Error('none'))),
    };

    TestBed.configureTestingModule({
      providers: [
        TournamentSettingsStore,
        { provide: LeagueManageService, useValue: manage },
        {
          provide: LeagueZoneService,
          useValue: {
            getSignUps: () => throwError(() => new Error('none')),
            getSignUpsDiscord: () => discordMembers,
            getRules: () => throwError(() => new Error('none')),
          },
        },
        {
          provide: TierListService,
          useValue: { getTierList: () => throwError(() => new Error('none')) },
        },
      ],
    });
    store = TestBed.inject(TournamentSettingsStore);
    store.load();
  });

  it('is ready before Discord says who is in the server', () => {
    expect(store.loading()).toBe(false);
    expect(store.discordMembers()).toBeNull();

    discordMembers.next({ members: [{ applicationId: 'a1', hasRole: true }] });
    expect(store.discordMembers()?.get('a1')?.hasRole).toBe(true);
    expect(store.discordMembers()?.has('a2')).toBe(false);
  });

  it('knows nobody is checked when Discord does not answer', () => {
    discordMembers.next({ members: null });
    expect(store.discordMembers()).toBeNull();
  });

  it('exposes the linked server after loading', () => {
    expect(store.discordLink()).toEqual({
      guildId: LINKED.guildId,
      guildName: 'Kanto League',
      verified: true,
    });
  });

  it('marks a server entered before linking existed as unverified', () => {
    manage.getTournamentSettings.mockReturnValue(
      of(settingsWith({ guildId: LINKED.guildId })),
    );

    store.load();

    expect(store.discordLink()?.verified).toBe(false);
  });

  it('forgets the server, role and channel on unlink', async () => {
    await firstValueFrom(store.unlinkDiscord());

    expect(store.discordLink()).toBeNull();
    expect(store.read<string>('discordGuildId')).toBe('');
    expect(store.read<string>('discordCoachRoleId')).toBe('');
    expect(store.read<string>('discordResultsChannelId')).toBe('');
  });

  it('loads the server channels and roles once, however many fields ask', () => {
    store.ensureDiscordTargets();
    store.ensureDiscordTargets();

    expect(manage.getDiscordTargets).toHaveBeenCalledTimes(1);
    expect(store.discordTargets()).toEqual({ status: 'ready', ...TARGETS });
  });

  it('keeps the failure so the fields can offer Try Again', () => {
    manage.getDiscordTargets.mockReturnValueOnce(
      throwError(() => new Error('down')),
    );

    store.ensureDiscordTargets();
    expect(store.discordTargets().status).toBe('error');

    store.loadDiscordTargets();
    expect(store.discordTargets().status).toBe('ready');
  });

  it('drops the loaded channels and roles on unlink', async () => {
    store.ensureDiscordTargets();

    await firstValueFrom(store.unlinkDiscord());

    expect(store.discordTargets().status).toBe('idle');
  });

  it('asks Discord for nothing when no server is linked', () => {
    manage.getTournamentSettings.mockReturnValue(of(settingsWith()));
    store.load();

    store.ensureDiscordTargets();

    expect(manage.getDiscordTargets).not.toHaveBeenCalled();
  });
});

describe('TournamentSettingsStore standings rules', () => {
  function setup(
    settings: Record<string, unknown>,
    facts: { played?: boolean; poolStatus?: string } = {},
  ) {
    const schedule = facts.played
      ? {
          rounds: [
            {
              stages: [
                {
                  slug: 'regular',
                  matchups: [{ winner: 'a' }, { winner: null }],
                },
              ],
            },
          ],
        }
      : null;
    const manage = {
      getTournamentSettings: jest.fn(() =>
        of({ ...settingsWith(), ...settings }),
      ),
      getSchedule: jest.fn(() =>
        schedule ? of(schedule) : throwError(() => new Error('none')),
      ),
      getTrades: jest.fn(() => throwError(() => new Error('none'))),
      updateTournamentSettings: jest.fn(() =>
        of({ message: 'Settings saved.' }),
      ),
    };
    TestBed.configureTestingModule({
      providers: [
        TournamentSettingsStore,
        { provide: LeagueManageService, useValue: manage },
        {
          provide: LeagueZoneService,
          useValue: {
            getSignUps: () =>
              facts.poolStatus
                ? of({
                    signups: [],
                    pools: [{ poolSlug: 'pool-a', name: 'Pool A' }],
                  })
                : throwError(() => new Error('none')),
            getPoolDetails: () => of({ status: facts.poolStatus }),
            getRules: () => throwError(() => new Error('none')),
          },
        },
        {
          provide: TierListService,
          useValue: { getTierList: () => throwError(() => new Error('none')) },
        },
      ],
    });
    const store = TestBed.inject(TournamentSettingsStore);
    store.load();
    return { store, manage };
  }

  it('loads the points and only the chosen tiebreakers', () => {
    const { store } = setup({
      standingsRules: {
        points: { win: 2, draw: 1, loss: 0 },
        tiebreakers: ['headToHead', 'gameDiff'],
      },
      standingsRulesCustomized: true,
    });

    expect(store.read<number>('pointsWin')).toBe(2);
    expect(store.read<string[]>('tiebreakers')).toEqual([
      'headToHead',
      'gameDiff',
    ]);
    expect(store.tiebreakersCustomized()).toBe(true);
  });

  it('enforces the budget and tier limits unless they are turned off', async () => {
    const { store, manage } = setup({
      draftClock: { mode: 'none', skipPenalty: 'half', penaltyWearsOff: false },
    });
    expect(store.read<boolean>('enforceBudget')).toBe(true);
    expect(store.read<boolean>('enforceTierLimits')).toBe(true);
    expect(store.read<string>('clockMode')).toBe('none');
    expect(store.read<string>('onTimeout')).toBe('skip');

    store.write('enforceBudget', false);
    store.write('enforceTierLimits', false);
    store.write('onTimeout', 'wait');
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        enforceBudget: false,
        enforceTierLimits: false,
        draftClock: expect.objectContaining({ onTimeout: 'wait' }),
      }),
    );
  });

  it('keeps results and trades as they were until a switch is changed', async () => {
    const { store, manage } = setup({});
    expect(store.draft()).toMatchObject({
      opponentApproval: false,
      requireReplays: false,
      teamTrades: true,
      freeAgents: true,
      tradesBy: 'organizers',
    });

    store.write('opponentApproval', true);
    store.write('tradesBy', 'coaches');
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        matchSettings: {
          chat: true,
          coachReporting: true,
          opponentApproval: true,
          requireReplays: false,
        },
        tradeSettings: {
          teams: true,
          freeAgents: true,
          approvedBy: 'coaches',
        },
      }),
    );
  });

  it('starts nothing automatically until asked, and sends the switches together', async () => {
    const { store, manage } = setup({});
    expect(store.draft().autoStartDrafts).toBe(false);
    expect(store.draft().autoStartRounds).toBe(false);

    store.write('autoStartRounds', true);
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        autoStart: { drafts: false, rounds: true, roundsEarly: false },
      }),
    );
  });

  it('starts with no platforms when none were set and saves a cleared list', async () => {
    expect(setup({}).store.read<string[]>('platforms')).toEqual([]);
    TestBed.resetTestingModule();

    const { store, manage } = setup({ platforms: ['showdown'] });
    expect(store.read<string[]>('platforms')).toEqual(['showdown']);
    store.write('platforms', []);
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith({
      platforms: [],
    });
  });

  it('saves a cleared Discord invite and description', async () => {
    const { store, manage } = setup({ discord: 'abc', description: 'Old' });

    store.write('discord', '');
    store.write('description', '');
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith({
      discord: '',
      description: '',
    });
  });

  it('flags an invite that is not a Discord link', () => {
    const { store } = setup({ discord: 'https://discord.gg/abc' });
    expect(store.errorFor('general.discord')).toBeNull();

    store.write('discord', 'https://example.com/abc');
    expect(store.errorFor('general.discord')).toBe(
      'Enter a Discord invite link.',
    );
  });

  it('saves points and order together as standingsRules', async () => {
    const { store, manage } = setup({});

    store.write('pointsDraw', 0);
    store.write('tiebreakers', [
      'gameDiff',
      'headToHead',
      'pokemonDiff',
      'strengthOfSchedule',
    ]);
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        standingsRules: {
          points: { win: 3, draw: 0, loss: 0 },
          tiebreakers: [
            'gameDiff',
            'headToHead',
            'pokemonDiff',
            'strengthOfSchedule',
          ],
        },
      }),
    );
    expect(store.tiebreakersCustomized()).toBe(true);
  });

  it('sends only the points when the order was not touched', async () => {
    const { store, manage } = setup({});

    store.write('pointsWin', 2);
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        standingsRules: { points: { win: 2, draw: 1, loss: 0 } },
      }),
    );
  });

  describe('locks', () => {
    const seasonDatePassed = { seasonStart: '2020-01-01T00:00:00.000Z' };
    const inPlay = { played: true, poolStatus: 'IN_PROGRESS' };

    it('ignores dates: a passed season start with no results locks nothing', () => {
      const { store } = setup(seasonDatePassed);

      expect(store.isLocked('standings')).toBe(false);
      expect(store.isLocked('roster')).toBe(false);
    });

    it('locks draft rules once a pool starts drafting', () => {
      const { store } = setup({}, { poolStatus: 'IN_PROGRESS' });

      expect(store.isLocked('roster')).toBe(true);
      expect(store.isLocked('standings')).toBe(false);
    });

    it('locks standings once a result is recorded, whatever the dates say', () => {
      const { store } = setup(
        { seasonStart: '2099-01-01T00:00:00.000Z' },
        { played: true },
      );

      expect(store.isLocked('standings')).toBe(true);
    });

    it('makes every section read-only once completed, with no unlock', () => {
      const { store } = setup({ completed: true });

      expect(store.readOnly()).toBe(true);
      expect(store.lockable('standings')).toBe(false);
      store.unlock('standings');
      expect(store.isLocked('standings')).toBe(true);
    });

    it('relocks an unlocked section after a save', async () => {
      const { store } = setup({}, inPlay);

      store.unlock('standings');
      expect(store.isLocked('standings')).toBe(false);

      store.write('pointsWin', 2);
      await firstValueFrom(store.saveSettings());

      expect(store.isLocked('standings')).toBe(true);
    });

    it('relocks when changes are reverted', () => {
      const { store } = setup({}, inPlay);

      store.unlock('roster');
      store.revertSettings();

      expect(store.isLocked('roster')).toBe(true);
    });

    it('unlocks one group at a time, sent as the section the server knows', async () => {
      const { store, manage } = setup({}, inPlay);

      store.unlock('trades');
      expect(store.isLocked('roster')).toBe(true);

      store.write('tradePointLimitEnabled', true);
      await firstValueFrom(store.saveSettings());

      expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
        expect.objectContaining({ unlocked: ['draft'] }),
      );
    });

    it('reports only unlocked sections that actually changed, with the note', async () => {
      const { store, manage } = setup({}, inPlay);

      store.unlock('roster');
      store.unlock('standings');
      store.write('pointsWin', 2);
      store.logNote.set('  Fixing a typo in the points  ');
      await firstValueFrom(store.saveSettings());

      expect(manage.updateTournamentSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          unlocked: ['standings'],
          reason: 'Fixing a typo in the points',
        }),
      );
      expect(store.logNote()).toBe('');
    });
  });
});

describe('TournamentSettingsStore pool assignments', () => {
  let store: TournamentSettingsStore;
  let league: { updateSignUps: jest.Mock };

  beforeEach(() => {
    const anything = () => of({});
    league = { updateSignUps: jest.fn(() => of({ message: 'ok' })) };

    TestBed.configureTestingModule({
      providers: [
        TournamentSettingsStore,
        {
          provide: LeagueManageService,
          useValue: new Proxy(
            {
              getTournamentSettings: () => of(settingsWith()),
              getSchedule: () => throwError(() => new Error('none')),
              getTrades: () => throwError(() => new Error('none')),
            } as Record<string, unknown>,
            { get: (target, key: string) => target[key] ?? anything },
          ),
        },
        {
          provide: LeagueZoneService,
          useValue: {
            ...league,
            getSignUps: () =>
              of({
                signups: [
                  {
                    id: 'coach-1',
                    applicationId: 'app-1',
                    teamId: 'team-1',
                    teamSlug: 'team-rocket',
                    name: 'Ash',
                    gameName: 'ash',
                    discordName: 'ash',
                    timezone: 'UTC',
                    experience: '',
                    status: 'approved',
                    teamName: 'Team Rocket',
                    signedUpAt: new Date('2026-09-01'),
                  },
                ],
                pools: [{ poolSlug: 'pool-a', name: 'Pool A' }],
              }),
            getRules: () => throwError(() => new Error('none')),
            getPoolDetails: () => throwError(() => new Error('none')),
          },
        },
        {
          provide: TierListService,
          useValue: { getTierList: () => throwError(() => new Error('none')) },
        },
      ],
    });
    store = TestBed.inject(TournamentSettingsStore);
    store.load();
  });

  it('assigns by team slug, not by coach id', async () => {
    store.assignTeam('coach-1', 'pool-a');

    await firstValueFrom(store.saveSettings());

    expect(league.updateSignUps).toHaveBeenCalledWith([
      { teamSlug: 'team-rocket', pool: 'pool-a', status: 'approved' },
    ]);
  });
});

describe('TournamentSettingsStore sign-up decisions', () => {
  let store: TournamentSettingsStore;
  let decideApplication: jest.Mock;

  function applicant(applicationId: string, status: string) {
    return {
      id: null,
      applicationId,
      teamId: null,
      teamSlug: null,
      name: applicationId,
      gameName: applicationId,
      discordName: applicationId,
      timezone: 'UTC',
      experience: '',
      status,
      teamName: 'Team',
      signedUpAt: new Date('2026-09-01'),
    };
  }

  beforeEach(() => {
    const anything = () => of({});
    decideApplication = jest.fn(() => of({}));

    TestBed.configureTestingModule({
      providers: [
        TournamentSettingsStore,
        {
          provide: LeagueManageService,
          useValue: new Proxy(
            {
              getTournamentSettings: () => of(settingsWith()),
              getSchedule: () => throwError(() => new Error('none')),
              getTrades: () => throwError(() => new Error('none')),
            } as Record<string, unknown>,
            { get: (target, key: string) => target[key] ?? anything },
          ),
        },
        {
          provide: LeagueZoneService,
          useValue: {
            decideApplication,
            updateSignUps: jest.fn(() => of({})),
            getSignUps: () =>
              of({
                signups: [
                  applicant('app-pending', 'pending'),
                  applicant('app-sub', 'waitlisted'),
                  {
                    ...applicant('app-team', 'approved'),
                    id: 'coach-1',
                    teamId: 'team-1',
                    teamSlug: 'vipers',
                    poolSlug: 'pool-a',
                  },
                ],
                pools: [{ poolSlug: 'pool-a', name: 'Pool A' }],
              }),
            getRules: () => throwError(() => new Error('none')),
            getPoolDetails: () => throwError(() => new Error('none')),
          },
        },
        {
          provide: TierListService,
          useValue: { getTierList: () => throwError(() => new Error('none')) },
        },
      ],
    });
    store = TestBed.inject(TournamentSettingsStore);
    store.load();
  });

  it('starts with nothing to save', () => {
    expect(store.applicantsDirtyCount()).toBe(0);
  });

  it('adds an applicant straight to the chosen pool', async () => {
    store.setSignUpChoice('app-pending', 'team:pool-a');

    await firstValueFrom(store.saveApplicants());

    expect(decideApplication).toHaveBeenCalledWith('app-pending', {
      status: 'approved',
      poolSlug: 'pool-a',
    });
  });

  it('waitlists an applicant', async () => {
    store.setSignUpChoice('app-pending', 'waitlisted');

    await firstValueFrom(store.saveApplicants());

    expect(decideApplication).toHaveBeenCalledWith('app-pending', {
      status: 'waitlisted',
    });
  });

  it('moves a waitlisted applicant onto a roster in a pool', async () => {
    store.setSignUpChoice('app-sub', 'team:pool-a');

    expect(store.applicantsDirtyCount()).toBe(1);
    await firstValueFrom(store.saveApplicants());

    expect(decideApplication).toHaveBeenCalledWith('app-sub', {
      status: 'approved',
      poolSlug: 'pool-a',
    });
  });

  it('keeps unsaved settings when applicant decisions are saved', async () => {
    store.write('name', 'Renamed');
    store.setSignUpChoice('app-pending', 'waitlisted');

    await firstValueFrom(store.saveApplicants());

    expect(store.draft().name).toBe('Renamed');
    expect(store.settingsDirtyCount()).toBe(1);
    expect(store.applicantsDirtyCount()).toBe(0);
  });

  it('marks a staged decision while the saved status stays put', () => {
    store.setSignUpChoice('app-pending', 'team:pool-a');

    expect(store.stagedSignUpIds().has('app-pending')).toBe(true);
    expect(store.savedSignUpsById().get('app-pending')?.status).toBe('pending');
  });

  it('sends the reason with a dropped team', async () => {
    store.setSignUpStatus('app-team', 'dropped', 'No-showed twice');

    await firstValueFrom(store.saveApplicants());

    expect(
      TestBed.inject(LeagueZoneService).updateSignUps,
    ).toHaveBeenCalledWith([
      {
        teamSlug: 'vipers',
        pool: undefined,
        status: 'dropped',
        reason: 'No-showed twice',
      },
    ]);
  });

  it('puts a dropped team back in its pool on undo', () => {
    store.setSignUpStatus('app-team', 'dropped');
    expect(store.pools()[0].teams).toEqual([]);

    store.undoSignUp('app-team');

    expect(store.pools()[0].teams).toEqual(['coach-1']);
    expect(store.applicantsDirtyCount()).toBe(0);
    expect(store.settingsDirtyCount()).toBe(0);
  });

  it('puts dropped teams back in their pools when decisions are discarded', () => {
    store.setSignUpStatus('app-team', 'dropped');

    store.revertApplicants();

    expect(store.pools()[0].teams).toEqual(['coach-1']);
    expect(store.settingsDirtyCount()).toBe(0);
  });

  it('forgets a choice that is changed back', () => {
    store.setSignUpChoice('app-pending', 'waitlisted');
    store.setSignUpChoice('app-pending', 'pending');

    expect(store.applicantsDirtyCount()).toBe(0);
  });
});

describe('TournamentSettingsStore shared pool rules', () => {
  const RULES = {
    sequentialTurns: true,
    orderProgression: 'snake' as const,
    noTimer: false,
    timerLength: 3600,
    draftStart: null,
    draftEnd: null,
    allowDuplicates: false,
    allowRemovals: false,
    picksVisibleTo: 'everyone' as const,
    channelId: null as string | null,
  };

  function setup(pools: Record<string, Record<string, unknown>>) {
    const manage = {
      getTournamentSettings: () => of({ ...settingsWith(), poolRules: RULES }),
      getSchedule: () => throwError(() => new Error('none')),
      getTrades: () => throwError(() => new Error('none')),
      updateTournamentSettings: jest.fn(() => of({})),
      updatePoolRules: jest.fn(() => of({})),
      setDraftOrderFor: jest.fn(() => of({})),
      createPool: jest.fn(() => of({ poolSlug: 'new', name: 'Pool New' })),
      deletePool: jest.fn(() => of({})),
    };
    const slugs = Object.keys(pools);
    TestBed.configureTestingModule({
      providers: [
        TournamentSettingsStore,
        { provide: LeagueManageService, useValue: manage },
        {
          provide: LeagueZoneService,
          useValue: {
            getSignUps: () =>
              of({
                signups: [],
                pools: slugs.map((slug) => ({ poolSlug: slug, name: slug })),
              }),
            getRules: () => throwError(() => new Error('none')),
            getPoolDetails: (slug: string) =>
              of({
                ...RULES,
                poolName: slug,
                status: 'PRE_DRAFT',
                useRandomSeeding: true,
                teamOrder: [],
                ...pools[slug],
              }),
          },
        },
        {
          provide: TierListService,
          useValue: { getTierList: () => throwError(() => new Error('none')) },
        },
      ],
    });
    const store = TestBed.inject(TournamentSettingsStore);
    store.load();
    const pool = (id: string) => store.pools().find((p) => p.id === id)!;
    const save = async () => {
      await firstValueFrom(store.saveSettings());
      return manage.updatePoolRules.mock.lastCall;
    };
    return { store, manage, pool, save };
  }

  it('shows which rules a pool changed from the shared ones', () => {
    const { store, pool } = setup({ a: {}, b: { timerLength: 600 } });
    expect(store.visibleOwnKeys(pool('a'))).toEqual([]);
    expect(store.visibleOwnKeys(pool('b'))).toEqual(['pickTimerMinutes']);
    expect(store.settingsDirtyCount()).toBe(0);
  });

  it('counts a shared change once and sends it without the pools that follow', async () => {
    const { store, pool, save } = setup({ a: {}, b: {}, c: {} });
    store.setShared('allowRemovals', true);
    expect(pool('c').allowRemovals).toBe(true);
    expect(store.settingsDirtyCount()).toBe(1);
    expect(await save()).toEqual([
      { shared: { allowRemovals: true }, pools: [] },
    ]);
    expect(store.settingsDirtyCount()).toBe(0);
  });

  it('keeps an own value while the shared one passes through it', async () => {
    const { store, pool, save } = setup({ a: {}, b: { timerLength: 600 } });
    store.setShared('pickTimerMinutes', 10);
    store.setShared('pickTimerMinutes', 100);
    expect(pool('b').pickTimerMinutes).toBe(10);
    expect(await save()).toEqual([
      {
        shared: { timerLength: 6000 },
        pools: [{ poolSlug: 'b', rules: { timerLength: 600 } }],
      },
    ]);
  });

  it('sends the shared value when a pool goes back to it', async () => {
    const { store, save } = setup({
      a: {},
      b: { orderProgression: 'linear' },
    });
    store.followShared('b', 'orderProgression');
    expect(store.settingsDirtyCount()).toBe(1);
    expect(await save()).toEqual([
      {
        shared: {},
        pools: [{ poolSlug: 'b', rules: { orderProgression: 'snake' } }],
      },
    ]);
  });

  it('has nothing to save when a pool is opened up but not changed', () => {
    const { store, pool } = setup({ a: {}, b: {} });
    store.setOwn('b', 'draftStart', pool('b').draftStart);
    expect(store.visibleOwnKeys(pool('b'))).toEqual(['draftStart']);
    expect(store.settingsDirtyCount()).toBe(0);
  });

  it('treats the only pool as the shared rules', async () => {
    const { store, pool, save } = setup({ a: { orderProgression: 'linear' } });
    expect(store.shared().orderProgression).toBe('linear');
    store.setShared('orderProgression', 'thuemorse');
    expect(pool('a').orderProgression).toBe('thuemorse');
    expect(store.settingsDirtyCount()).toBe(1);
    expect(await save()).toEqual([
      { shared: { orderProgression: 'thuemorse' }, pools: [] },
    ]);
  });

  it('starts a new pool from the shared rules, unsaved changes included', async () => {
    const { store, pool, save } = setup({ a: { timerLength: 7200 } });
    store.setShared('allowRemovals', true);
    await firstValueFrom(store.addPool('Pool New'));
    expect(pool('new')).toMatchObject({
      pickTimerMinutes: 120,
      allowRemovals: true,
    });
    expect(store.visibleOwnKeys(pool('a'))).toEqual([]);
    expect(store.settingsDirtyCount()).toBe(1);
    expect(await save()).toEqual([
      { shared: { allowRemovals: true }, pools: [] },
    ]);
  });

  it('puts everything back on revert', () => {
    const { store, pool } = setup({ a: {}, b: { timerLength: 600 } });
    store.followShared('b', 'pickTimerMinutes');
    store.setShared('allowDuplicates', true);
    store.revertSettings();
    expect(pool('b').pickTimerMinutes).toBe(10);
    expect(store.shared().allowDuplicates).toBe(false);
    expect(store.settingsDirtyCount()).toBe(0);
  });

  it('gives each pool its own channel, then one for all again', async () => {
    const { store, pool, save } = setup({ a: {}, b: {} });
    store.setShared('channelId', '1');
    await save();
    store.setSeparateChannels(true);
    store.setOwn('b', 'channelId', '2');
    expect(store.separateChannels()).toBe(true);
    expect(await save()).toEqual([
      {
        shared: { channelId: null },
        pools: [
          { poolSlug: 'a', rules: { channelId: '1' } },
          { poolSlug: 'b', rules: { channelId: '2' } },
        ],
      },
    ]);
    store.setSeparateChannels(false);
    expect(store.separateChannels()).toBe(false);
    expect(pool('b').channelId).toBe('1');
  });

  it('reports shared dates that do not work once, not on every pool', () => {
    const { store, pool } = setup({ a: {}, b: {} });
    store.setShared('draftStart', '2027-02-02T10:00');
    store.setShared('draftEnd', '2027-02-01T10:00');
    expect(store.sharedDatesError()).toBe('This pool closes before it opens.');
    expect(store.poolError(pool('a'))).toBeNull();
    store.setOwn('b', 'draftEnd', '2027-01-01T10:00');
    expect(store.poolError(pool('b'))).toBe(
      'This pool closes before it opens.',
    );
  });
});

describe('TournamentSettingsStore visibility', () => {
  function setup(settings: Record<string, unknown>) {
    const manage = {
      getTournamentSettings: jest.fn(() =>
        of({ ...settingsWith(), ...settings }),
      ),
      getSchedule: jest.fn(() => throwError(() => new Error('none'))),
      getTrades: jest.fn(() => throwError(() => new Error('none'))),
      updateTournamentSettings: jest.fn(() =>
        of({ message: 'Settings saved.' }),
      ),
      transitionPhase: jest.fn(() => of({ phase: 'completed' })),
    };
    TestBed.configureTestingModule({
      providers: [
        TournamentSettingsStore,
        { provide: LeagueManageService, useValue: manage },
        {
          provide: LeagueZoneService,
          useValue: {
            getSignUps: () => throwError(() => new Error('none')),
            getRules: () => throwError(() => new Error('none')),
          },
        },
        {
          provide: TierListService,
          useValue: { getTierList: () => throwError(() => new Error('none')) },
        },
      ],
    });
    const store = TestBed.inject(TournamentSettingsStore);
    store.load();
    return { store, manage };
  }

  it('defaults to public and not advertised', () => {
    const { store } = setup({});

    expect(store.read<string>('visibility')).toBe('public');
    expect(store.read<boolean>('advertised')).toBe(false);
  });

  it('saves advertised when it is the only change', async () => {
    const { store, manage } = setup({ signUpAccess: 'open' });

    store.write('advertised', true);
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith({
      advertised: true,
    });
  });

  it('never saves private with open access and clears advertised', async () => {
    const { store, manage } = setup({
      signUpAccess: 'open',
      advertised: true,
    });

    store.write('visibility', 'private');
    expect(store.read<string>('signUpAccess')).toBe('invite');
    expect(store.read<boolean>('advertised')).toBe(false);
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith({
      visibility: 'private',
      advertised: false,
      signUpAccess: 'invite',
    });
  });

  it('keeps advertised when access later closes', async () => {
    const { store, manage } = setup({
      signUpAccess: 'open',
      advertised: true,
    });

    store.write('signUpAccess', 'closed');
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith({
      signUpAccess: 'closed',
    });
    expect(store.read<boolean>('advertised')).toBe(true);
  });

  it('saves only visibility and the note on a completed tournament', async () => {
    const { store, manage } = setup({
      completed: true,
      signUpAccess: 'open',
      advertised: true,
    });

    store.write('visibility', 'private');
    store.write('name', 'Renamed');
    store.logNote.set('Hiding the season');
    await firstValueFrom(store.saveSettings());

    expect(manage.updateTournamentSettings).toHaveBeenCalledWith({
      visibility: 'private',
      reason: 'Hiding the season',
    });
  });

  it('sends the chosen visibility with the complete move', async () => {
    const { store, manage } = setup({ visibility: 'private' });

    await firstValueFrom(store.completeTournament('public'));

    expect(manage.transitionPhase).toHaveBeenCalledWith(
      'complete',
      undefined,
      'public',
    );
    expect(store.read<string>('visibility')).toBe('public');
  });
});
