import { EMPTY_SETTINGS } from './tournament-settings.store';
import {
  ArtifactState,
  DraftPoolValue,
  Lifecycle,
  SettingsContext,
  SettingsValue,
  SignUpValue,
  canAdvertise,
  nextSteps,
  poolErrors,
  reconcileSettings,
  settingsErrors,
} from './settings-schema';

function artifacts(overrides: Partial<ArtifactState> = {}): ArtifactState {
  return {
    tierList: {
      name: 'Gen 9 OU',
      slug: 'list',
      format: 'Singles',
      ruleset: 'Gen9',
      pokemonCount: 400,
      tiers: [],
      source: 'custom',
    },
    schedule: { stageCount: 1, roundCount: 7, matchupCount: 28, playedCount: 10 },
    rules: { sectionCount: 0, wordCount: 0 },
    ...overrides,
  };
}

function pool(overrides: Partial<DraftPoolValue> = {}): DraftPoolValue {
  return {
    id: 'pool-a',
    name: 'Draft Pool',
    slug: 'pool-a',
    channelId: '',
    status: 'PRE_DRAFT',
    draftStart: '2026-11-01T20:00',
    draftEnd: '',
    orderProgression: 'snake',
    sequentialTurns: true,
    pickTimerEnabled: true,
    pickTimerMinutes: 60,
    useRandomSeeding: true,
    orderRevealAt: '',
    orderDrawnAt: null,
    picksVisibleTo: 'everyone',
    allowDuplicates: false,
    allowRemovals: false,
    teams: [],
    ...overrides,
  };
}

function context(
  phase: Lifecycle,
  overrides: Partial<SettingsContext> = {},
): SettingsContext {
  return {
    value: { seasonStart: '', completed: false } as SettingsValue,
    pools: [pool()],
    signUps: [],
    unassigned: [],
    artifacts: artifacts(),
    phase,
    ...overrides,
  };
}

const ids = (c: SettingsContext) => nextSteps(c).map((step) => step.id);

describe('nextSteps', () => {
  it('asks for a tier list, then to open sign-ups, before anything else', () => {
    expect(
      ids(
        context('setup', {
          artifacts: artifacts({
            tierList: { ...artifacts().tierList, name: null },
          }),
        }),
      ),
    ).toEqual(['tier-list', 'open-signups']);
    expect(ids(context('setup'))).toEqual(['open-signups']);
  });

  it('leaves out settings that already have defaults', () => {
    const steps = ids(context('setup'));
    expect(steps).not.toContain('name');
    expect(steps).not.toContain('discord');
    expect(steps).not.toContain('scoring');
  });

  it('lists only what blocks the draft while sign-ups are open', () => {
    const pending = { status: 'pending' } as SignUpValue;
    const waiting = { status: 'approved' } as SignUpValue;
    expect(
      ids(
        context('signups', {
          signUps: [pending],
          unassigned: [waiting],
          pools: [pool({ draftStart: '' })],
        }),
      ),
    ).toEqual(['review', 'unassigned', 'draft-window']);
    expect(ids(context('signups'))).toEqual(['lock-roster']);
  });

  it('asks for draft windows and the schedule once the roster is locked', () => {
    expect(
      ids(
        context('roster-locked', {
          pools: [pool({ draftStart: '' })],
          artifacts: artifacts({
            schedule: { stageCount: 0, roundCount: 0, matchupCount: 0, playedCount: 0 },
          }),
        }),
      ),
    ).toEqual(['draft-window', 'schedule']);
  });

  it('asks for a pool when there is none', () => {
    expect(ids(context('signups', { pools: [] }))).toEqual(['pool']);
  });

  it('asks for the schedule and the season start once the draft is on', () => {
    expect(
      ids(
        context('drafting', {
          artifacts: artifacts({
            schedule: { stageCount: 0, roundCount: 0, matchupCount: 0, playedCount: 0 },
          }),
        }),
      ),
    ).toEqual(['schedule', 'season-start']);
  });

  it('asks for the final results review once every match has a result', () => {
    expect(ids(context('matches'))).toEqual([]);
    const done = context('matches', {
      artifacts: artifacts({
        schedule: { stageCount: 2, roundCount: 9, matchupCount: 31, playedCount: 31 },
      }),
    });
    expect(ids(done)).toEqual(['complete']);
    expect(nextSteps(done)[0].target).toEqual({
      kind: 'page',
      path: ['final-results'],
    });
  });

  it('asks nothing once the tournament is completed', () => {
    expect(ids(context('completed'))).toEqual([]);
  });
});

describe('settingsErrors', () => {
  const issues = (value: Partial<SettingsValue>) =>
    settingsErrors({ ...EMPTY_SETTINGS, name: 'Cup', ...value }).map(
      ({ nodeId }) => nodeId,
    );
  const badBank = { bankMaxEnabled: true, bankStart: 3600, bankMax: 60 };
  const badPause = {
    pauseMode: 'fixed',
    pauseStart: '08:00',
    pauseEnd: '08:00',
  } as const;

  it('checks the clock only for the settings its type uses', () => {
    expect(issues({ ...badBank, ...badPause, clockMode: 'bank' })).toEqual([
      'clock.bank',
      'clock.pauses',
    ]);
    expect(issues({ ...badBank, ...badPause, clockMode: 'turn' })).toEqual([
      'clock.pauses',
    ]);
    expect(issues({ ...badBank, ...badPause, clockMode: 'none' })).toEqual([]);
  });

  it('asks nothing of a completed tournament', () => {
    expect(issues({ name: '', completed: true })).toEqual([]);
  });
});

describe('poolErrors', () => {
  it('refuses a reveal time after drafting opens', () => {
    expect(
      poolErrors(pool({ orderRevealAt: '2026-11-02T20:00' })).map(
        (issue) => issue.message,
      ),
    ).toEqual(['The order would be revealed after drafting opens.']);
    expect(poolErrors(pool({ orderRevealAt: '2026-10-31T20:00' }))).toEqual([]);
  });

  it('ignores the reveal time once the order is drawn', () => {
    expect(
      poolErrors(
        pool({
          orderRevealAt: '2026-11-02T20:00',
          orderDrawnAt: '2026-10-30T00:00:00Z',
        }),
      ),
    ).toEqual([]);
  });
});

describe('visibility rules', () => {
  const base = {
    visibility: 'public',
    advertised: true,
    signUpAccess: 'open',
    completed: false,
  } as SettingsValue;

  it('turns open access into invite and clears advertise when private', () => {
    expect(reconcileSettings({ ...base, visibility: 'private' })).toMatchObject(
      { signUpAccess: 'invite', advertised: false },
    );
  });

  it('keeps closed access and leaves public settings alone', () => {
    expect(
      reconcileSettings({ ...base, visibility: 'private', signUpAccess: 'closed' }),
    ).toMatchObject({ signUpAccess: 'closed' });
    expect(reconcileSettings(base)).toBe(base);
  });

  it('only allows turning advertise on while public and open', () => {
    expect(canAdvertise(base)).toBe(true);
    expect(canAdvertise({ ...base, signUpAccess: 'closed' })).toBe(false);
    expect(canAdvertise({ ...base, visibility: 'private' })).toBe(false);
  });
});
