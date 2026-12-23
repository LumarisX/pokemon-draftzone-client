import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  concat,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { ApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import {
  LeagueTier,
  TierListMeta,
} from '@pdz/features/tier-lists/tier-list.model';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import {
  PoolRulesChange,
  DiscordSettingsResponse,
  DiscordTargets,
  LeagueManageService,
} from '../league-manage/league-manage.service';
import { LeagueZoneService } from '../league-zone.service';
import { League } from '../league.interface';
import {
  DEFAULT_SHARED,
  DEFAULT_TIMER_MINUTES,
  POOL_ROW_KEYS,
  PoolRowKey,
  PoolRulesPayload,
  SHARED_KEYS,
  SharedKey,
  SharedPool,
  appliesTo,
  differingKeys,
  fixedInPool,
  sharedFrom,
} from './pool-rules';
import {
  ArtifactState,
  DraftPoolValue,
  NodeIssue,
  PrizeShare,
  SETTINGS_LOCKS,
  SettingsLockId,
  SettingsValue,
  SignUpStatus,
  SignUpValue,
  parseSignUpChoice,
  signUpChoiceKey,
  TierListState,
  TierRequirement,
  TournamentVisibility,
  reconcileSettings,
  defaultTiebreakers,
  draftNotStarted,
  nextSteps,
  poolErrors,
  LockFacts,
  lockKeys,
  sectionById,
  sectionLock,
  settingsErrors,
} from './settings-schema';

export const EMPTY_SETTINGS: SettingsValue = {
  name: '',
  description: '',
  logo: null,
  discord: '',
  platforms: [],
  visibility: 'public',
  advertised: false,
  signUpDeadline: '',
  signUpAccess: 'open',
  requireDiscord: false,
  signUpQuestions: [],
  maxTeamsEnabled: false,
  maxTeams: 12,
  draftCountMin: 1,
  draftCountMax: 1,
  pointTotalEnabled: false,
  pointTotal: 0,
  enforceBudget: true,
  tierRequirements: [],
  enforceTierLimits: true,
  tradePointLimitEnabled: false,
  tradePointLimit: 0,
  teamTrades: true,
  freeAgents: true,
  tradesBy: 'organizers',
  clockMode: 'turn',
  onTimeout: 'skip',
  skipPenalty: 'half',
  penaltyWearsOff: false,
  bankStart: 3600,
  bankPerPick: 0,
  bankMaxEnabled: false,
  bankMax: 3600,
  turnLimitEnabled: false,
  turnLimit: 3600,
  pauseMode: 'off',
  pauseStart: '00:00',
  pauseEnd: '08:00',
  pauseTimezone: '',
  draftStart: '',
  draftEnd: '',
  seasonStart: '',
  diffMode: 'pokemon',
  pointsWin: 3,
  pointsDraw: 1,
  pointsLoss: 0,
  tiebreakers: defaultTiebreakers('pokemon'),
  forfeitGameDiff: 0,
  forfeitPokemonDiff: 0,
  matchupChat: true,
  coachReporting: true,
  opponentApproval: false,
  requireReplays: false,
  autoStartDrafts: false,
  autoStartRounds: false,
  startRoundsEarly: false,
  discordGuildId: '',
  discordCoachRoleId: '',
  discordAutoGrantCoachRole: true,
  discordSignUpChannelId: '',
  discordResultsChannelId: '',
  discordTradesChannelId: '',
  discordRoundsChannelId: '',
  prizeSplit: [],
  completed: false,
};

const EMPTY_ARTIFACTS: ArtifactState = {
  tierList: {
    name: null,
    slug: null,
    format: '',
    ruleset: '',
    pokemonCount: 0,
    tiers: [],
    source: null,
  },
  schedule: { stageCount: 0, roundCount: 0, matchupCount: 0, playedCount: 0 },
  rules: { sectionCount: 0, wordCount: 0 },
};

function equal(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toLocalInput(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function fromLocalInput(value: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

type Phase = League.TournamentLifecyclePhase;

function phaseReasons(err: unknown): string[] {
  const reasons =
    err instanceof ApiError ? err.details?.['reasons'] : undefined;
  if (
    Array.isArray(reasons) &&
    reasons.length &&
    reasons.every((reason) => typeof reason === 'string')
  )
    return reasons;
  return [apiErrorMessage(err, 'Could not change the tournament phase.')];
}

type SettingsResponse =
  ReturnType<LeagueManageService['getTournamentSettings']> extends Observable<
    infer T
  >
    ? T
    : never;

@Injectable()
export class TournamentSettingsStore {
  private readonly manage = inject(LeagueManageService);
  private readonly league = inject(LeagueZoneService);
  private readonly tierLists = inject(TierListService);

  private readonly savedValue = signal<SettingsValue>(EMPTY_SETTINGS);
  private readonly draftValue = signal<SettingsValue>(EMPTY_SETTINGS);
  private readonly savedPools = signal<DraftPoolValue[]>([]);
  private readonly draftPools = signal<DraftPoolValue[]>([]);
  private readonly savedShared = signal<SharedPool>(DEFAULT_SHARED);
  private readonly draftShared = signal<SharedPool>(DEFAULT_SHARED);
  private readonly savedOwn = signal<OwnRules>({});
  private readonly draftOwn = signal<OwnRules>({});
  private readonly savedSignUps = signal<SignUpValue[]>([]);
  private readonly draftSignUps = signal<SignUpValue[]>([]);
  private readonly artifactState = signal<ArtifactState>(EMPTY_ARTIFACTS);

  private readonly signUpTokenValue = signal<string | null>(null);
  readonly signUpToken = this.signUpTokenValue.asReadonly();

  setSignUpToken(token: string): void {
    this.signUpTokenValue.set(token);
  }

  private readonly tiebreakersCustomizedValue = signal(false);
  readonly tiebreakersCustomized = this.tiebreakersCustomizedValue.asReadonly();

  private readonly roundLiveValue = signal(true);
  readonly roundLive = this.roundLiveValue.asReadonly();

  private readonly discordLinkValue = signal<DiscordLink | null>(null);
  readonly discordLink = this.discordLinkValue.asReadonly();

  private readonly discordTargetsValue = signal<DiscordTargetsState>({
    status: 'idle',
  });
  readonly discordTargets = this.discordTargetsValue.asReadonly();

  private readonly discordMembersValue = signal<ReadonlyMap<
    string,
    { hasRole: boolean }
  > | null>(null);
  readonly discordMembers = this.discordMembersValue.asReadonly();

  private loadDiscordMembers(): void {
    if (!this.savedValue().discordGuildId) {
      this.discordMembersValue.set(null);
      return;
    }
    optional(this.league.getSignUpsDiscord()).subscribe((response) => {
      const members = response?.members;
      this.discordMembersValue.set(
        members
          ? new Map(members.map((entry) => [entry.applicationId, entry]))
          : null,
      );
    });
  }

  ensureDiscordTargets(): void {
    if (this.discordTargetsValue().status === 'idle') this.loadDiscordTargets();
  }

  loadDiscordTargets(): void {
    if (!this.savedValue().discordGuildId) return;
    this.discordTargetsValue.set({ status: 'loading' });
    this.manage.getDiscordTargets().subscribe({
      next: (targets) =>
        this.discordTargetsValue.set({ status: 'ready', ...targets }),
      error: (err) =>
        this.discordTargetsValue.set({
          status: 'error',
          message: apiErrorMessage(err, 'Could not load your Discord server.'),
        }),
    });
  }

  unlinkDiscord(): Observable<unknown> {
    return this.manage
      .unlinkDiscord()
      .pipe(map(() => this.applyDiscordSettings(undefined)));
  }

  private applyDiscordSettings(discord: DiscordSettingsResponse | undefined) {
    this.discordLinkValue.set(discordLinkFrom(discord));

    const guildId = discord?.guildId ?? '';
    if (guildId === this.savedValue().discordGuildId) return;

    this.discordTargetsValue.set({ status: 'idle' });
    const patch = {
      discordGuildId: guildId,
      discordCoachRoleId: discord?.coachRoleId ?? '',
      discordSignUpChannelId: discord?.signUpChannelId ?? '',
      discordResultsChannelId: discord?.resultsChannelId ?? '',
      discordTradesChannelId: discord?.tradesChannelId ?? '',
      discordRoundsChannelId: discord?.roundsChannelId ?? '',
    };
    this.savedValue.update((value) => ({ ...value, ...patch }));
    this.draftValue.update((value) => ({ ...value, ...patch }));
    const clearChannel = (pool: DraftPoolValue) => ({ ...pool, channelId: '' });
    this.savedPools.update((pools) => pools.map(clearChannel));
    this.draftPools.update((pools) => pools.map(clearChannel));
    this.savedShared.update((rules) => ({ ...rules, channelId: '' }));
    this.draftShared.update((rules) => ({ ...rules, channelId: '' }));
    const clearOwn = (own: OwnRules): OwnRules =>
      Object.fromEntries(
        Object.entries(own).map(([id, keys]) => [
          id,
          keys.filter((key) => key !== 'channelId'),
        ]),
      );
    this.savedOwn.update(clearOwn);
    this.draftOwn.update(clearOwn);
  }

  readonly pendingReports = signal(0);
  readonly pendingTrades = signal(0);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);

  readonly artifacts = this.artifactState.asReadonly();
  readonly saved = this.savedValue.asReadonly();
  readonly draft = this.draftValue.asReadonly();
  readonly pools = this.draftPools.asReadonly();
  readonly signUps = this.draftSignUps.asReadonly();

  readonly poolCount = computed(() => this.pools().length);
  readonly collapsed = computed(() => this.poolCount() <= 1);

  readonly shared = computed(() =>
    sharedRules(this.pools(), this.draftShared()),
  );
  private readonly sharedBefore = computed(() =>
    sharedRules(this.savedPools(), this.savedShared()),
  );
  readonly sharedDirtyKeys = computed(() =>
    differingKeys(this.shared(), this.sharedBefore()),
  );
  readonly separateChannels = computed(() =>
    this.pools().some((pool) => this.ownKeys(pool).includes('channelId')),
  );

  private ownKeys(pool: DraftPoolValue): readonly SharedKey[] {
    if (this.collapsed()) return [];
    return this.draftOwn()[pool.id] ?? differingKeys(pool, this.draftShared());
  }

  private ownKeysBefore(pool: DraftPoolValue): readonly SharedKey[] {
    if (this.savedPools().length <= 1) return [];
    return this.savedOwn()[pool.id] ?? differingKeys(pool, this.savedShared());
  }

  visibleOwnKeys(pool: DraftPoolValue): PoolRowKey[] {
    const { clockMode } = this.draftValue();
    const own = this.ownKeys(pool);
    return POOL_ROW_KEYS.filter(
      (key) => own.includes(key) && appliesTo(key, pool, clockMode),
    );
  }

  setShared<K extends SharedKey>(key: K, value: SharedPool[K]): void {
    const following = this.pools().filter(
      (pool) => !this.ownKeys(pool).includes(key) && !fixedInPool(key, pool),
    );
    this.pinOwn();
    this.draftShared.set({ ...this.shared(), [key]: value });
    for (const pool of following) this.patchPool(pool.id, { [key]: value });
  }

  setOwn<K extends SharedKey>(
    poolId: string,
    key: K,
    value: SharedPool[K],
  ): void {
    this.pinOwn();
    this.draftOwn.update((own) => ({
      ...own,
      [poolId]: [...new Set([...(own[poolId] ?? []), key])],
    }));
    this.patchPool(poolId, { [key]: value });
  }

  followShared(poolId: string, key: SharedKey): void {
    this.pinOwn();
    this.draftOwn.update((own) => ({
      ...own,
      [poolId]: (own[poolId] ?? []).filter((kept) => kept !== key),
    }));
    this.patchPool(poolId, { [key]: this.draftShared()[key] });
  }

  setSeparateChannels(separate: boolean): void {
    if (separate) {
      for (const pool of this.pools())
        this.setOwn(pool.id, 'channelId', pool.channelId);
      this.setShared('channelId', '');
      return;
    }
    const channel =
      this.pools().find((pool) => pool.channelId)?.channelId ?? '';
    for (const pool of this.pools()) this.followShared(pool.id, 'channelId');
    this.setShared('channelId', channel);
  }

  private pinOwn(): void {
    if (this.collapsed()) return;
    this.draftOwn.set(
      Object.fromEntries(
        this.pools().map((pool) => [pool.id, this.ownKeys(pool)]),
      ),
    );
  }

  private readonly phaseValue = signal<Phase>('setup');
  readonly phase = this.phaseValue.asReadonly();

  private readonly deletionValue = signal<League.Deletion | null>(null);
  readonly deletion = this.deletionValue.asReadonly();

  private readonly phaseBlockersValue = signal<string[]>([]);
  readonly phaseBlockers = this.phaseBlockersValue.asReadonly();

  transitionPhase(action: League.PhaseTransition): Observable<unknown> {
    this.saving.set(true);
    this.phaseBlockersValue.set([]);
    return this.manage.transitionPhase(action).pipe(
      tap({
        next: ({ phase }) => {
          this.phaseValue.set(phase);
          this.saving.set(false);
        },
        error: (err) => {
          this.phaseBlockersValue.set(phaseReasons(err));
          this.saving.set(false);
        },
      }),
    );
  }

  readonly signUpsOpen = computed(() => {
    const saved = this.savedValue();
    if (saved.signUpAccess === 'closed') return false;
    const deadline = fromLocalInput(saved.signUpDeadline);
    return !deadline || Date.now() <= deadline.getTime();
  });

  readonly approved = computed(() =>
    this.signUps().filter((entry) => entry.status === 'approved'),
  );

  readonly statusCounts = computed(() => {
    const counts: Record<SignUpStatus, number> = {
      pending: 0,
      waitlisted: 0,
      approved: 0,
      denied: 0,
      dropped: 0,
    };
    for (const entry of this.signUps()) counts[entry.status] += 1;
    return counts;
  });

  readonly unassigned = computed(() => {
    const placed = new Set(this.pools().flatMap((pool) => pool.teams));
    return this.approved().filter(
      (entry) => !!entry.id && !placed.has(entry.id),
    );
  });

  readonly addedPoolId = signal<string | null>(null);

  readonly dirtyKeys = computed(() => {
    const saved = this.savedValue();
    const draft = this.draftValue();
    return (Object.keys(draft) as (keyof SettingsValue)[]).filter(
      (key) => !equal(saved[key], draft[key]),
    );
  });

  readonly errors = computed<NodeIssue[]>(() => {
    const draft = this.draftValue();
    if (draft.completed) return [];
    const cleared = !!this.savedValue().signUpDeadline && !draft.signUpDeadline;
    return [
      ...settingsErrors(draft),
      ...(cleared
        ? [
            {
              nodeId: 'signup.deadline',
              poolId: null,
              message: 'Set a deadline.',
            },
          ]
        : []),
      ...this.pools().flatMap((pool) => poolErrors(pool)),
    ];
  });

  readonly nextSteps = computed(() =>
    nextSteps({
      value: this.savedValue(),
      pools: this.savedPools(),
      signUps: this.savedSignUps(),
      unassigned: this.unassigned(),
      artifacts: this.artifactState(),
      phase: this.phase(),
    }),
  );

  refreshTierList(): Observable<void> {
    return forkJoin({
      settings: this.manage.getTournamentSettings(),
      tierList: optional(this.tierLists.getTierList()),
    }).pipe(
      map(({ settings, tierList }) => {
        const tierRequirements = (settings.tierRequirements ?? []).map(
          (req) => ({
            tierId: req.tierId,
            required: req.required,
            max: req.max ?? null,
          }),
        );
        this.savedValue.update((value) => ({ ...value, tierRequirements }));
        this.draftValue.update((value) => ({ ...value, tierRequirements }));
        this.artifactState.update((state) => ({
          ...state,
          tierList: tierListArtifact(settings, tierList),
        }));
      }),
    );
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      settings: this.manage.getTournamentSettings(),
      tierList: optional(this.tierLists.getTierList()),
      coaches: optional(this.league.getSignUps()),
      schedule: optional(this.manage.getSchedule()),
      rules: optional(this.league.getRules()),
      trades: optional(this.manage.getTrades()),
    })
      .pipe(
        switchMap((data) => {
          const slugs = (data.coaches?.pools ?? []).map(
            (entry) => entry.poolSlug,
          );
          if (!slugs.length) return of({ ...data, details: [] });
          return forkJoin(
            slugs.map((slug) =>
              this.league.getPoolDetails(slug).pipe(catchError(() => of(null))),
            ),
          ).pipe(map((details) => ({ ...data, details })));
        }),
      )
      .subscribe({
        next: ({
          settings,
          tierList,
          coaches,
          schedule,
          rules,
          trades,
          details,
        }) => {
          this.hydrate(
            settings,
            tierList,
            coaches,
            schedule,
            rules,
            trades,
            details,
          );
          this.loading.set(false);
          this.loadDiscordMembers();
        },
        error: (err) => {
          this.loadError.set(
            apiErrorMessage(err, 'Failed to load tournament settings.'),
          );
          this.loading.set(false);
        },
      });
  }

  private hydrate(
    settings: SettingsResponse,
    tierList: TierListResponse | null,
    coaches: CoachesResponse | null,
    schedule: ScheduleResponse | null,
    rules: League.RuleSection[] | null,
    trades: TradesResponse | null,
    details: (DraftDetailsResponse | null)[],
  ): void {
    this.roundLiveValue.set(!schedule || schedule.currentRoundIndex >= 0);
    const value: SettingsValue = {
      name: settings.name,
      description: settings.description ?? '',
      logo: settings.logo ?? null,
      discord: settings.discord ?? '',
      platforms: [...(settings.platforms ?? [])],
      visibility: settings.visibility ?? 'public',
      advertised: settings.advertised ?? false,
      signUpDeadline: toLocalInput(settings.signUpDeadline),
      signUpAccess: settings.signUpAccess ?? 'open',
      requireDiscord: settings.requireDiscord ?? false,
      signUpQuestions: (settings.signUpQuestions ?? []).map((question) => ({
        id: question.id,
        label: question.label,
        help: question.help ?? '',
        type: question.type,
        options: [...(question.options ?? [])],
        required: question.required,
        maxLength: question.maxLength ?? null,
        dependsOnQuestionId: question.dependsOn?.questionId ?? null,
        dependsOnEquals: question.dependsOn?.equals ?? '',
        archived: question.archived ?? false,
      })),
      maxTeamsEnabled: settings.maxTeams != null,
      maxTeams: settings.maxTeams ?? 12,
      draftCountMin: settings.draftCount?.min ?? 1,
      draftCountMax: settings.draftCount?.max ?? 1,
      pointTotalEnabled: settings.pointTotal != null,
      pointTotal: settings.pointTotal ?? 0,
      enforceBudget: settings.enforceBudget !== false,
      enforceTierLimits: settings.enforceTierLimits !== false,
      tierRequirements: (settings.tierRequirements ?? []).map((req) => ({
        tierId: req.tierId,
        required: req.required,
        max: req.max ?? null,
      })),
      tradePointLimitEnabled: settings.tradePointLimit != null,
      tradePointLimit: settings.tradePointLimit ?? 0,
      teamTrades: settings.tradeSettings?.teams !== false,
      freeAgents: settings.tradeSettings?.freeAgents !== false,
      tradesBy: settings.tradeSettings?.approvedBy ?? 'organizers',
      clockMode: settings.draftClock?.mode ?? 'turn',
      onTimeout: settings.draftClock?.onTimeout ?? 'skip',
      skipPenalty: settings.draftClock?.skipPenalty ?? 'half',
      penaltyWearsOff: settings.draftClock?.penaltyWearsOff === true,
      bankStart: settings.draftClock?.bank?.start ?? 3600,
      bankPerPick: settings.draftClock?.bank?.perPick ?? 0,
      bankMaxEnabled: settings.draftClock?.bank?.max != null,
      bankMax:
        settings.draftClock?.bank?.max ??
        settings.draftClock?.bank?.start ??
        3600,
      turnLimitEnabled: settings.draftClock?.bank?.turnLimit != null,
      turnLimit: settings.draftClock?.bank?.turnLimit ?? 3600,
      pauseMode: settings.draftClock?.pauseHours?.mode ?? 'off',
      pauseStart: settings.draftClock?.pauseHours?.start ?? '00:00',
      pauseEnd: settings.draftClock?.pauseHours?.end ?? '08:00',
      pauseTimezone:
        settings.draftClock?.pauseHours?.timezone ??
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      draftStart: toLocalInput(settings.draftStart),
      draftEnd: toLocalInput(settings.draftEnd),
      seasonStart: toLocalInput(settings.seasonStart),
      diffMode: settings.diffMode ?? 'pokemon',
      pointsWin: settings.standingsRules?.points.win ?? 3,
      pointsDraw: settings.standingsRules?.points.draw ?? 1,
      pointsLoss: settings.standingsRules?.points.loss ?? 0,
      tiebreakers:
        settings.standingsRules?.tiebreakers ??
        defaultTiebreakers(settings.diffMode ?? 'pokemon'),
      forfeitGameDiff: settings.forfeit?.gameDiff ?? 0,
      forfeitPokemonDiff: settings.forfeit?.pokemonDiff ?? 0,
      matchupChat: settings.matchSettings?.chat !== false,
      coachReporting: settings.matchSettings?.coachReporting !== false,
      opponentApproval: settings.matchSettings?.opponentApproval === true,
      requireReplays: settings.matchSettings?.requireReplays === true,
      autoStartDrafts: settings.autoStart?.drafts === true,
      autoStartRounds: settings.autoStart?.rounds === true,
      startRoundsEarly: settings.autoStart?.roundsEarly === true,
      discordGuildId: settings.discordSettings?.guildId ?? '',
      discordCoachRoleId: settings.discordSettings?.coachRoleId ?? '',
      discordAutoGrantCoachRole:
        settings.discordSettings?.autoGrantCoachRole !== false,
      discordSignUpChannelId: settings.discordSettings?.signUpChannelId ?? '',
      discordResultsChannelId: settings.discordSettings?.resultsChannelId ?? '',
      discordTradesChannelId: settings.discordSettings?.tradesChannelId ?? '',
      discordRoundsChannelId: settings.discordSettings?.roundsChannelId ?? '',
      prizeSplit: [...(settings.prizeSplit ?? [])].sort(
        (a, b) => a.place - b.place,
      ),
      completed: settings.completed ?? false,
    };

    this.phaseValue.set(settings.phase ?? 'setup');
    this.deletionValue.set(settings.deletion ?? null);
    this.signUpTokenValue.set(settings.signUpToken ?? null);
    this.discordLinkValue.set(discordLinkFrom(settings.discordSettings));
    if (value.discordGuildId !== this.savedValue().discordGuildId)
      this.discordTargetsValue.set({ status: 'idle' });

    const { signUps, pools } = buildRoster(coaches, details);

    this.artifactState.set({
      tierList: tierListArtifact(settings, tierList),
      schedule: summariseSchedule(schedule),
      rules: summariseRules(rules),
    });

    this.pendingReports.set(countPendingReports(schedule));
    this.pendingTrades.set(countPendingTrades(trades));
    this.tiebreakersCustomizedValue.set(
      settings.standingsRulesCustomized ?? false,
    );

    this.relock();
    this.savedValue.set(value);
    this.draftValue.set(clone(value));
    this.savedPools.set(pools);
    this.draftPools.set(clone(pools));
    this.savedSignUps.set(signUps);
    this.draftSignUps.set(clone(signUps));
    const shared = settings.poolRules
      ? sharedValue(settings.poolRules)
      : sharedFrom(pools[0] ?? DEFAULT_SHARED);
    this.savedShared.set(shared);
    this.draftShared.set(shared);
    this.savedOwn.set({});
    this.draftOwn.set({});
    this.addedPoolId.set(null);
  }

  refreshRoster(): void {
    this.reloadRoster().subscribe({
      error: (err) =>
        this.saveError.set(
          apiErrorMessage(
            err,
            'Saved, but the applicant list did not refresh.',
          ),
        ),
    });
  }

  reloadRoster(): Observable<void> {
    return this.league.getSignUps().pipe(
      switchMap((coaches) => {
        const slugs = coaches.pools.map((entry) => entry.poolSlug);
        if (!slugs.length) return of({ coaches, details: [] });
        return forkJoin(
          slugs.map((slug) =>
            this.league.getPoolDetails(slug).pipe(catchError(() => of(null))),
          ),
        ).pipe(map((details) => ({ coaches, details })));
      }),
      map(({ coaches, details }) => {
        const { signUps, pools } = buildRoster(coaches, details);
        const withTeams = (current: DraftPoolValue[]) =>
          pools.map((fresh) => {
            const local = current.find((pool) => pool.id === fresh.id);
            return local ? { ...local, teams: fresh.teams } : fresh;
          });
        this.savedPools.set(withTeams(this.savedPools()));
        this.draftPools.set(clone(withTeams(this.draftPools())));
        this.savedSignUps.set(signUps);
        this.draftSignUps.set(clone(signUps));
        this.loadDiscordMembers();
      }),
    );
  }

  signUpById(id: string): SignUpValue | undefined {
    return this.signUps().find((entry) => entry.id === id);
  }

  poolTeams(poolId: string): SignUpValue[] {
    const pool = this.pools().find((entry) => entry.id === poolId);
    if (!pool) return [];
    return pool.teams
      .map((id) => this.signUpById(id))
      .filter((entry): entry is SignUpValue => !!entry);
  }

  read<T>(key: string, poolId?: string | null): T {
    if (poolId) {
      const pool = this.pools().find((entry) => entry.id === poolId);
      return (pool as unknown as Record<string, T>)?.[key];
    }
    return (this.draftValue() as unknown as Record<string, T>)[key];
  }

  savedPoolChannel(poolId: string): string {
    return (
      this.savedPools().find((pool) => pool.id === poolId)?.channelId ?? ''
    );
  }

  readonly sharedDatesError = computed(() => {
    const following = new Set(
      this.pools()
        .filter((pool) => {
          const own = this.ownKeys(pool);
          return !own.includes('draftStart') && !own.includes('draftEnd');
        })
        .map(({ id }) => id),
    );
    return (
      this.errors().find(
        ({ nodeId, poolId }) =>
          nodeId === 'pool.window' && !!poolId && following.has(poolId),
      )?.message ?? null
    );
  });

  poolError(pool: DraftPoolValue): string | null {
    const own = this.ownKeys(pool);
    const ownDates = own.includes('draftStart') || own.includes('draftEnd');
    return (
      (ownDates ? this.errorFor('pool.window', pool.id) : null) ??
      this.errorFor('pool.reveal', pool.id)
    );
  }

  write(key: string, value: unknown, poolId?: string | null): void {
    if (poolId) {
      this.patchPool(poolId, { [key]: value } as Partial<DraftPoolValue>);
      return;
    }
    this.draftValue.update((current) =>
      reconcileSettings({ ...current, [key]: value }),
    );
  }

  errorFor(nodeId: string, poolId: string | null = null): string | null {
    return (
      this.errors().find(
        (entry) => entry.nodeId === nodeId && entry.poolId === poolId,
      )?.message ?? null
    );
  }

  readonly settingsDirtyCount = computed(
    () =>
      this.dirtyKeys().length +
      this.sharedDirtyKeys().length +
      this.pools().filter((pool) => this.changedPoolKeys(pool.id).length)
        .length,
  );

  readonly settingsHaveErrors = computed(() => this.errors().length > 0);

  readonly applicantsDirtyCount = computed(() => this.changedStatuses().length);

  readonly savedSignUpsById = computed(
    () =>
      new Map(this.savedSignUps().map((entry) => [entry.applicationId, entry])),
  );

  readonly stagedSignUpIds = computed(
    () => new Set(this.changedStatuses().map((entry) => entry.applicationId)),
  );

  private readonly unlockedIds = signal<ReadonlySet<SettingsLockId>>(new Set());

  readonly readOnly = computed(() => this.savedValue().completed);

  readonly lockFacts = computed<LockFacts>(() => ({
    draftStarted: this.savedPools().some(
      (pool) => !draftNotStarted(pool.status),
    ),
    resultsIn: this.artifacts().schedule.playedCount > 0,
  }));

  readonly logNote = signal('');

  lockable(id: SettingsLockId): boolean {
    if (this.readOnly()) return false;
    const { section } = SETTINGS_LOCKS[id];
    return sectionLock(sectionById(section), this.lockFacts()) !== null;
  }

  isLocked(id: SettingsLockId): boolean {
    if (this.readOnly()) return true;
    return this.lockable(id) && !this.unlockedIds().has(id);
  }

  private unlockedWithChanges(): ('draft' | 'standings')[] {
    const dirty = new Set<string>(this.dirtyKeys());
    const changed = [...this.unlockedIds()].filter((id) =>
      lockKeys(id).some((key) => dirty.has(key)),
    );
    return [...new Set(changed.map((id) => SETTINGS_LOCKS[id].section))];
  }

  isUnlocked(id: SettingsLockId): boolean {
    return this.unlockedIds().has(id);
  }

  unlock(id: SettingsLockId): void {
    this.unlockedIds.update((ids) => new Set(ids).add(id));
  }

  relock(): void {
    this.unlockedIds.set(new Set());
  }

  changedPoolKeys(poolId: string): string[] {
    const saved = this.savedPools().find((pool) => pool.id === poolId);
    const draft = this.pools().find((pool) => pool.id === poolId);
    if (!saved || !draft) return [];
    const own = new Set<string>([
      ...this.ownKeys(draft),
      ...this.ownKeysBefore(saved),
    ]);
    const shared = new Set<string>(SHARED_KEYS);
    return (Object.keys(draft) as (keyof DraftPoolValue)[]).filter(
      (key) =>
        !equal(saved[key], draft[key]) && (!shared.has(key) || own.has(key)),
    );
  }

  saveSettings(): Observable<unknown> {
    this.saving.set(true);
    this.saveError.set(null);

    const requests: Observable<unknown>[] = [];
    const settings = {
      ...(this.settingsPatch() ?? {}),
    };
    if (Object.keys(settings).length) {
      const unlocked = this.unlockedWithChanges();
      const reason = this.logNote().trim();
      requests.push(
        this.manage.updateTournamentSettings({
          ...settings,
          ...(unlocked.length && { unlocked }),
          ...(reason && { reason }),
        }),
      );
    }
    const assignments = this.membershipPatch();
    if (assignments.length) {
      requests.push(this.league.updateSignUps(assignments));
    }
    const rules = this.poolRulesPatch();
    if (rules) {
      const reason = this.logNote().trim();
      requests.push(
        this.manage.updatePoolRules({ ...rules, ...(reason && { reason }) }),
      );
    }
    requests.push(...this.orderRequests());

    const work = requests.length ? forkJoin(requests) : of([]);
    return work.pipe(
      tap({
        next: () => {
          if (
            'standingsRules' in settings &&
            settings.standingsRules?.tiebreakers
          )
            this.tiebreakersCustomizedValue.set(true);
          this.savedValue.set(clone(this.draftValue()));
          this.draftShared.set(this.shared());
          this.savedShared.set(this.draftShared());
          this.savedPools.set(clone(this.draftPools()));
          this.savedOwn.set({});
          this.draftOwn.set({});
          this.logNote.set('');
          this.relock();
          this.saving.set(false);
        },
        error: (err) => {
          this.saveError.set(
            apiErrorMessage(err, 'Failed to save. Please try again.'),
          );
          this.saving.set(false);
        },
      }),
    );
  }

  revertSettings(): void {
    this.draftValue.set(clone(this.savedValue()));
    this.draftPools.set(clone(this.savedPools()));
    this.draftShared.set(this.savedShared());
    this.draftOwn.set(this.savedOwn());
    this.logNote.set('');
    this.relock();
  }

  saveApplicants(): Observable<unknown> {
    this.saving.set(true);
    this.saveError.set(null);

    const requests: Observable<unknown>[] = [];
    const decisions = this.statusDecisions();
    if (decisions.length) {
      requests.push(
        concat(
          ...decisions.map(({ applicationId, ...decision }) =>
            this.league.decideApplication(applicationId, decision),
          ),
        ),
      );
    }
    const teamStatuses = this.teamStatusPatch();
    if (teamStatuses.length) {
      requests.push(this.league.updateSignUps(teamStatuses));
    }

    const work = requests.length ? forkJoin(requests) : of([]);
    return work.pipe(
      tap({
        next: () => {
          this.savedSignUps.set(clone(this.draftSignUps()));
          this.saving.set(false);
          this.refreshRoster();
        },
        error: (err) => {
          this.saveError.set(
            apiErrorMessage(err, 'Failed to save. Please try again.'),
          );
          this.saving.set(false);
        },
      }),
    );
  }

  revertApplicants(): void {
    for (const entry of this.changedStatuses()) {
      if (entry.id) this.restorePool(entry.id);
    }
    this.draftSignUps.set(clone(this.savedSignUps()));
  }

  undoSignUp(applicationId: string): void {
    const saved = this.savedSignUpsById().get(applicationId);
    if (!saved) return;
    if (saved.id) this.restorePool(saved.id);
    this.draftSignUps.update((entries) =>
      entries.map((entry) =>
        entry.applicationId === applicationId ? clone(saved) : entry,
      ),
    );
  }

  private restorePool(coachId: string): void {
    const saved = new Map(
      this.savedPools().map((pool) => [pool.id, pool.teams]),
    );
    this.draftPools.update((pools) =>
      pools.map((pool) => {
        const index = (saved.get(pool.id) ?? []).indexOf(coachId);
        const has = pool.teams.includes(coachId);
        if (index < 0) {
          return has
            ? { ...pool, teams: pool.teams.filter((id) => id !== coachId) }
            : pool;
        }
        if (has) return pool;
        const teams = [...pool.teams];
        teams.splice(Math.min(index, teams.length), 0, coachId);
        return { ...pool, teams };
      }),
    );
  }

  completeTournament(visibility?: TournamentVisibility): Observable<unknown> {
    this.saving.set(true);
    this.saveError.set(null);
    return this.manage.transitionPhase('complete', undefined, visibility).pipe(
      tap({
        next: () => {
          const apply = (value: SettingsValue): SettingsValue => ({
            ...value,
            completed: true,
            ...(visibility && { visibility }),
          });
          this.savedValue.update(apply);
          this.draftValue.update(apply);
          this.phaseValue.set('completed');
          this.saving.set(false);
        },
        error: (err) => {
          this.saveError.set(
            apiErrorMessage(err, 'Could not complete the tournament.'),
          );
          this.saving.set(false);
        },
      }),
    );
  }

  openSignUps(
    deadline: string,
    access: 'open' | 'invite',
  ): Observable<unknown> {
    this.saving.set(true);
    this.saveError.set(null);
    return this.manage
      .updateTournamentSettings({
        signUpDeadline: fromLocalInput(deadline),
        signUpAccess: access,
      })
      .pipe(
        tap(() => {
          const apply = (value: SettingsValue): SettingsValue => ({
            ...value,
            signUpDeadline: deadline,
            signUpAccess: access,
          });
          this.savedValue.update(apply);
          this.draftValue.update(apply);
        }),
        switchMap(() =>
          this.phase() === 'setup'
            ? this.manage.transitionPhase('open-signups')
            : of({ phase: this.phase() }),
        ),
        tap({
          next: ({ phase }) => {
            this.phaseValue.set(phase);
            this.saving.set(false);
          },
          error: (err) => {
            this.saveError.set(
              apiErrorMessage(err, 'Could not open sign-ups.'),
            );
            this.saving.set(false);
          },
        }),
      );
  }

  private settingsPatch():
    Parameters<LeagueManageService['updateTournamentSettings']>[0] | null {
    const dirty = this.dirtyKeys();
    if (!dirty.length) return null;

    const v = this.draftValue();
    const touched = (...names: (keyof SettingsValue)[]) =>
      names.some((name) => dirty.includes(name));

    if (this.savedValue().completed)
      return touched('visibility') ? { visibility: v.visibility } : null;

    const priv = v.visibility === 'private';

    return {
      ...(touched('visibility') ? { visibility: v.visibility } : {}),
      ...(touched('advertised', 'visibility')
        ? { advertised: priv ? false : v.advertised }
        : {}),
      ...(touched('name') ? { name: v.name } : {}),
      ...(touched('description') ? { description: v.description } : {}),
      ...(touched('logo') ? { logo: v.logo } : {}),
      ...(touched('platforms') ? { platforms: v.platforms } : {}),
      ...(touched('signUpDeadline')
        ? { signUpDeadline: fromLocalInput(v.signUpDeadline) }
        : {}),
      ...(touched('maxTeamsEnabled', 'maxTeams')
        ? { maxTeams: v.maxTeamsEnabled ? v.maxTeams : null }
        : {}),
      ...(touched('signUpAccess', 'visibility')
        ? {
            signUpAccess:
              priv && v.signUpAccess === 'open' ? 'invite' : v.signUpAccess,
          }
        : {}),
      ...(touched('requireDiscord')
        ? { requireDiscord: v.requireDiscord }
        : {}),
      ...(touched('signUpQuestions')
        ? {
            signUpQuestions: v.signUpQuestions.map((question) => ({
              id: question.id,
              label: question.label.trim(),
              help: question.help.trim() || undefined,
              type: question.type,
              options: question.options.filter((option) => option.trim()),
              required: question.required,
              maxLength: question.maxLength ?? undefined,
              dependsOn: question.dependsOnQuestionId
                ? {
                    questionId: question.dependsOnQuestionId,
                    equals: question.dependsOnEquals,
                  }
                : undefined,
              archived: question.archived,
            })),
          }
        : {}),
      ...(touched('seasonStart')
        ? { seasonStart: fromLocalInput(v.seasonStart) }
        : {}),
      ...(touched('draftCountMin', 'draftCountMax')
        ? { draftCount: { min: v.draftCountMin, max: v.draftCountMax } }
        : {}),
      ...(touched('pointTotalEnabled', 'pointTotal')
        ? { pointTotal: v.pointTotalEnabled ? v.pointTotal : null }
        : {}),
      ...(touched('enforceBudget') ? { enforceBudget: v.enforceBudget } : {}),
      ...(touched('enforceTierLimits')
        ? { enforceTierLimits: v.enforceTierLimits }
        : {}),
      ...(touched('tradePointLimitEnabled', 'tradePointLimit')
        ? {
            tradePointLimit: v.tradePointLimitEnabled
              ? v.tradePointLimit
              : null,
          }
        : {}),
      ...(touched('teamTrades', 'freeAgents', 'tradesBy')
        ? {
            tradeSettings: {
              teams: v.teamTrades,
              freeAgents: v.freeAgents,
              approvedBy: v.tradesBy,
            },
          }
        : {}),
      ...(touched('tierRequirements')
        ? {
            tierRequirements: v.tierRequirements
              .filter((req) => req.required > 0 || req.max != null)
              .map((req) => ({
                tierId: req.tierId,
                required: req.required,
                ...(req.max == null ? {} : { max: req.max }),
              })),
          }
        : {}),
      ...(touched('prizeSplit') ? { prizeSplit: v.prizeSplit } : {}),
      ...(touched('diffMode') ? { diffMode: v.diffMode } : {}),
      ...(touched('pointsWin', 'pointsDraw', 'pointsLoss', 'tiebreakers')
        ? {
            standingsRules: {
              ...(touched('pointsWin', 'pointsDraw', 'pointsLoss')
                ? {
                    points: {
                      win: v.pointsWin,
                      draw: v.pointsDraw,
                      loss: v.pointsLoss,
                    },
                  }
                : {}),
              ...(touched('tiebreakers') ? { tiebreakers: v.tiebreakers } : {}),
            },
          }
        : {}),
      ...(touched('forfeitGameDiff', 'forfeitPokemonDiff')
        ? {
            forfeit: {
              gameDiff: v.forfeitGameDiff,
              pokemonDiff: v.forfeitPokemonDiff,
            },
          }
        : {}),
      ...(touched('autoStartDrafts', 'autoStartRounds', 'startRoundsEarly')
        ? {
            autoStart: {
              drafts: v.autoStartDrafts,
              rounds: v.autoStartRounds,
              roundsEarly: v.startRoundsEarly,
            },
          }
        : {}),
      ...(touched(
        'matchupChat',
        'coachReporting',
        'opponentApproval',
        'requireReplays',
      )
        ? {
            matchSettings: {
              chat: v.matchupChat,
              coachReporting: v.coachReporting,
              opponentApproval: v.opponentApproval,
              requireReplays: v.requireReplays,
            },
          }
        : {}),
      ...(touched(
        'clockMode',
        'onTimeout',
        'bankStart',
        'bankPerPick',
        'bankMaxEnabled',
        'bankMax',
        'turnLimitEnabled',
        'turnLimit',
        'skipPenalty',
        'penaltyWearsOff',
        'pauseMode',
        'pauseStart',
        'pauseEnd',
        'pauseTimezone',
      )
        ? {
            draftClock: {
              mode: v.clockMode,
              onTimeout: v.onTimeout,
              bank: {
                start: v.bankStart,
                perPick: v.bankPerPick,
                max: v.bankMaxEnabled ? v.bankMax : null,
                turnLimit: v.turnLimitEnabled ? v.turnLimit : null,
              },
              skipPenalty: v.skipPenalty,
              penaltyWearsOff: v.penaltyWearsOff,
              pauseHours: {
                mode: v.pauseMode,
                start: v.pauseStart,
                end: v.pauseEnd,
                ...(v.pauseMode === 'fixed'
                  ? { timezone: v.pauseTimezone }
                  : {}),
              },
            },
          }
        : {}),
      ...(touched('discord') ? { discord: v.discord.trim() } : {}),
      ...(touched(
        'discordCoachRoleId',
        'discordAutoGrantCoachRole',
        'discordSignUpChannelId',
        'discordResultsChannelId',
        'discordTradesChannelId',
        'discordRoundsChannelId',
      )
        ? {
            discordSettings: {
              coachRoleId: v.discordCoachRoleId || undefined,
              autoGrantCoachRole: v.discordAutoGrantCoachRole,
              signUpChannelId: v.discordSignUpChannelId || undefined,
              resultsChannelId: v.discordResultsChannelId || null,
              tradesChannelId: v.discordTradesChannelId || null,
              roundsChannelId: v.discordRoundsChannelId || null,
            },
          }
        : {}),
    };
  }

  private changedStatuses(): SignUpValue[] {
    const saved = new Map(
      this.savedSignUps().map((entry) => [
        entry.applicationId,
        signUpChoiceKey(entry),
      ]),
    );
    return this.signUps().filter(
      (entry) => saved.get(entry.applicationId) !== signUpChoiceKey(entry),
    );
  }

  private statusDecisions(): {
    applicationId: string;
    status: SignUpStatus;
    poolSlug?: string;
  }[] {
    return this.changedStatuses()
      .filter((entry) => !entry.teamId)
      .map((entry) => ({
        applicationId: entry.applicationId,
        status: entry.status,
        ...(entry.seat?.pool ? { poolSlug: entry.seat.pool } : {}),
      }));
  }

  private teamStatusPatch(): SignUpAssignment[] {
    const pool = this.poolBySignUp(this.pools());
    return this.changedStatuses().flatMap((entry) =>
      entry.teamSlug && entry.id
        ? [
            {
              teamSlug: entry.teamSlug,
              pool: pool.get(entry.id),
              status: entry.status,
              ...(entry.dropReason && { reason: entry.dropReason }),
            },
          ]
        : [],
    );
  }

  private membershipPatch(): SignUpAssignment[] {
    const saved = this.poolBySignUp(this.savedPools());
    const current = this.poolBySignUp(this.pools());
    return this.signUps().flatMap((entry) => {
      const coachId = entry.id;
      if (!coachId || !entry.teamSlug) return [];
      const pool = current.get(coachId);
      return saved.get(coachId) === pool
        ? []
        : [{ teamSlug: entry.teamSlug, pool, status: entry.status }];
    });
  }

  private poolBySignUp(
    pools: DraftPoolValue[],
  ): Map<string, string | undefined> {
    const map = new Map<string, string | undefined>();
    for (const pool of pools) {
      for (const id of pool.teams) map.set(id, pool.slug);
    }
    return map;
  }

  private poolRulesPatch(): PoolRulesChange | null {
    const sharedKeys = this.sharedDirtyKeys();
    const saved = new Map(this.savedPools().map((pool) => [pool.id, pool]));
    const pools = this.pools().flatMap((pool) => {
      const before = saved.get(pool.id);
      if (!before) return [];
      const own = this.ownKeys(pool);
      const ownBefore = this.ownKeysBefore(before);
      const keys = SHARED_KEYS.filter((key) => {
        const moved = before[key] !== pool[key];
        if (own.includes(key)) return moved || sharedKeys.includes(key);
        return ownBefore.includes(key) && moved;
      });
      const change: PoolRulesChange['pools'][number] = {
        poolSlug: pool.slug,
        ...(keys.length && { rules: rulesPayload(keys, pool) }),
        ...(before.name !== pool.name && { name: pool.name }),
        ...(before.orderRevealAt !== pool.orderRevealAt && {
          orderRevealAt:
            fromLocalInput(pool.orderRevealAt)?.toISOString() ?? null,
        }),
      };
      return Object.keys(change).length > 1 ? [change] : [];
    });
    if (!sharedKeys.length && !pools.length) return null;
    return { shared: rulesPayload(sharedKeys, this.shared()), pools };
  }

  private orderRequests(): Observable<unknown>[] {
    const saved = new Map(this.savedPools().map((pool) => [pool.id, pool]));
    return this.pools().flatMap((pool) => {
      const before = saved.get(pool.id);
      if (!before || !draftNotStarted(pool.status)) return [];
      if (
        before.useRandomSeeding === pool.useRandomSeeding &&
        equal(before.teams, pool.teams)
      )
        return [];
      const order = pool.teams
        .map((id) => this.signUpById(id)?.teamId)
        .filter((id): id is string => !!id);
      return [
        this.manage.setDraftOrderFor(pool.slug, {
          useRandomSeeding: pool.useRandomSeeding,
          ...(pool.useRandomSeeding ? {} : { order }),
        }),
      ];
    });
  }

  nextPoolName(): string {
    const taken = new Set(this.pools().map((pool) => pool.name.trim()));
    if (!taken.size) return 'Draft Pool';
    for (let index = taken.size + 1; ; index += 1) {
      const name = `Pool ${index}`;
      if (!taken.has(name)) return name;
    }
  }

  addPool(name: string): Observable<unknown> {
    this.saving.set(true);
    this.saveError.set(null);
    return this.manage.createPool({ name }).pipe(
      tap({
        next: (created) => {
          const before = this.sharedBefore();
          const current = this.shared();
          this.pinOwn();
          this.savedShared.set(before);
          this.draftShared.set(current);
          const pool: DraftPoolValue = {
            ...before,
            id: created.poolSlug,
            slug: created.poolSlug,
            name: created.name,
            status: 'PRE_DRAFT',
            useRandomSeeding: true,
            orderRevealAt: '',
            orderDrawnAt: null,
            teams: [],
          };
          this.savedPools.update((pools) => [...pools, clone(pool)]);
          this.draftPools.update((pools) => [
            ...pools,
            { ...pool, ...current },
          ]);
          this.draftOwn.update((own) => ({ ...own, [pool.id]: [] }));
          this.addedPoolId.set(pool.id);
          this.saving.set(false);
        },
        error: (err) => {
          this.saveError.set(
            apiErrorMessage(err, 'Could not create that pool.'),
          );
          this.saving.set(false);
        },
      }),
    );
  }

  removePool(poolId: string): Observable<unknown> {
    const pool = this.pools().find((entry) => entry.id === poolId);
    if (!pool) return of(null);

    this.saving.set(true);
    this.saveError.set(null);
    return this.manage.deletePool(pool.slug).pipe(
      tap({
        next: () => {
          const without = (pools: DraftPoolValue[]) =>
            pools.filter((entry) => entry.id !== poolId);
          this.savedPools.update(without);
          this.draftPools.update(without);
          this.saving.set(false);
        },
        error: (err) => {
          this.saveError.set(
            apiErrorMessage(err, 'Could not delete that pool.'),
          );
          this.saving.set(false);
        },
      }),
    );
  }

  private patchPool(poolId: string, patch: Partial<DraftPoolValue>): void {
    this.draftPools.update((pools) =>
      pools.map((pool) => (pool.id === poolId ? { ...pool, ...patch } : pool)),
    );
  }

  renumberPool(poolId: string, from: number, to: number): void {
    const pool = this.pools().find((entry) => entry.id === poolId);
    if (!pool) return;
    const teams = [...pool.teams];
    const [moved] = teams.splice(from, 1);
    teams.splice(to, 0, moved);
    this.patchPool(poolId, { teams });
  }

  assignTeam(signUpId: string, toPoolId: string | null): void {
    this.draftPools.update((pools) =>
      pools.map((pool) => {
        const without = pool.teams.filter((id) => id !== signUpId);
        if (pool.id !== toPoolId) {
          return without.length === pool.teams.length
            ? pool
            : { ...pool, teams: without };
        }
        return { ...pool, teams: [...without, signUpId] };
      }),
    );
  }

  setSignUpStatus(
    applicationId: string,
    status: SignUpStatus,
    dropReason?: string,
  ): void {
    const coachId = this.signUps().find(
      (entry) => entry.applicationId === applicationId,
    )?.id;
    this.draftSignUps.update((entries) =>
      entries.map((entry) =>
        entry.applicationId === applicationId
          ? {
              ...entry,
              status,
              dropReason: status === 'dropped' ? dropReason : undefined,
            }
          : entry,
      ),
    );
    if (status !== 'approved' && coachId) this.assignTeam(coachId, null);
  }

  setSignUpChoice(applicationId: string, key: string): void {
    const saved = this.savedSignUps().find(
      (entry) => entry.applicationId === applicationId,
    );
    const { status, seat } = parseSignUpChoice(key);
    const unchanged = saved && signUpChoiceKey(saved) === key;
    this.draftSignUps.update((entries) =>
      entries.map((entry) =>
        entry.applicationId === applicationId
          ? { ...entry, status, seat: unchanged ? saved.seat : seat }
          : entry,
      ),
    );
  }

  setChoiceForAll(applicationIds: readonly string[], key: string): void {
    for (const id of applicationIds) this.setSignUpChoice(id, key);
  }

  seatAtRandom(
    applicationIds: readonly string[],
    poolSlugs: readonly string[],
  ): Observable<unknown> {
    this.saving.set(true);
    this.saveError.set(null);
    return this.league.seatAtRandom(applicationIds, poolSlugs).pipe(
      tap({
        next: () => {
          this.saving.set(false);
          this.refreshRoster();
        },
        error: (err) => {
          this.saveError.set(
            apiErrorMessage(err, 'Could not place those teams.'),
          );
          this.saving.set(false);
        },
      }),
    );
  }

  patchSignUp(
    applicationId: string,
    changes: {
      name?: string;
      gameName?: string;
      timezone?: string;
      teamName?: string;
      logo?: string;
    },
  ): void {
    const apply = (entry: SignUpValue): SignUpValue =>
      entry.applicationId === applicationId
        ? {
            ...entry,
            ...(changes.name === undefined ? {} : { coach: changes.name }),
            ...(changes.gameName === undefined
              ? {}
              : { showdownName: changes.gameName }),
            ...(changes.timezone === undefined
              ? {}
              : { timezone: changes.timezone }),
            ...(changes.teamName === undefined
              ? {}
              : { teamName: changes.teamName }),
            ...(changes.logo === undefined ? {} : { logo: changes.logo }),
          }
        : entry;

    this.draftSignUps.update((entries) => entries.map(apply));
    this.savedSignUps.update((entries) => entries.map(apply));
  }

  dropSignUp(applicationId: string): void {
    const coachId = this.signUps().find(
      (entry) => entry.applicationId === applicationId,
    )?.id;
    const without = (entries: SignUpValue[]) =>
      entries.filter((entry) => entry.applicationId !== applicationId);
    this.draftSignUps.update(without);
    this.savedSignUps.update(without);
    if (!coachId) return;
    this.assignTeam(coachId, null);
    this.savedPools.update((pools) =>
      pools.map((pool) => ({
        ...pool,
        teams: pool.teams.filter((id) => id !== coachId),
      })),
    );
  }
}

type SignUpAssignment = {
  teamSlug: string;
  pool?: string;
  status: League.SignUpStatus;
  reason?: string;
};

type TierListResponse = {
  tierList: LeagueTier[];
  format?: string;
  ruleset?: string;
  name?: string;
  meta?: TierListMeta;
};

type CoachesResponse = {
  signups: League.LeagueSignUp[];
  pools: { name: string; poolSlug: string }[];
};

type TradesResponse = {
  rounds: {
    name: string;
    trades: { status: string; awaitingTeamId?: string | null }[];
  }[];
};

type ScheduleResponse = {
  rounds: League.ScheduleRound[];
  currentRoundIndex: number;
};

type DraftDetailsResponse = {
  poolName: string;
  teamOrder: string[];
  useRandomSeeding: boolean;
  orderDrawnAt?: string | null;
  orderRevealAt?: string | null;
  channelId?: string;
  orderProgression: 'snake' | 'linear' | 'thuemorse';
  sequentialTurns: boolean;
  picksVisibleTo: 'everyone' | 'ownTeam';
  allowDuplicates: boolean;
  allowRemovals: boolean;
  status: 'PRE_DRAFT' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';
  noTimer: boolean;
  poolNoTimer?: boolean;
  timerLength?: number;
  draftStart?: string;
  draftEnd?: string;
};

type OwnRules = Record<string, readonly SharedKey[]>;

function sharedRules(
  pools: readonly DraftPoolValue[],
  shared: SharedPool,
): SharedPool {
  return pools.length === 1 ? sharedFrom(pools[0]) : shared;
}

function sharedValue(rules: PoolRulesPayload): SharedPool {
  return {
    pickTimerEnabled: !rules.noTimer,
    pickTimerMinutes: secondsToMinutes(rules.timerLength),
    sequentialTurns: rules.sequentialTurns ?? DEFAULT_SHARED.sequentialTurns,
    orderProgression: rules.orderProgression ?? DEFAULT_SHARED.orderProgression,
    draftStart: toLocalInput(rules.draftStart),
    draftEnd: toLocalInput(rules.draftEnd),
    allowDuplicates: rules.allowDuplicates ?? DEFAULT_SHARED.allowDuplicates,
    allowRemovals: rules.allowRemovals ?? DEFAULT_SHARED.allowRemovals,
    picksVisibleTo: rules.picksVisibleTo ?? DEFAULT_SHARED.picksVisibleTo,
    channelId: rules.channelId ?? '',
  };
}

function rulesPayload(
  keys: readonly SharedKey[],
  rules: SharedPool,
): PoolRulesPayload {
  const date = (value: string) => fromLocalInput(value)?.toISOString() ?? null;
  const all: Record<SharedKey, PoolRulesPayload> = {
    pickTimerEnabled: { noTimer: !rules.pickTimerEnabled },
    pickTimerMinutes: { timerLength: Math.round(rules.pickTimerMinutes * 60) },
    sequentialTurns: { sequentialTurns: rules.sequentialTurns },
    orderProgression: { orderProgression: rules.orderProgression },
    draftStart: { draftStart: date(rules.draftStart) },
    draftEnd: { draftEnd: date(rules.draftEnd) },
    allowDuplicates: { allowDuplicates: rules.allowDuplicates },
    allowRemovals: { allowRemovals: rules.allowRemovals },
    picksVisibleTo: { picksVisibleTo: rules.picksVisibleTo },
    channelId: { channelId: rules.channelId || null },
  };
  return Object.assign({}, ...keys.map((key) => all[key]));
}

function buildRoster(
  coaches: CoachesResponse | null,
  details: (DraftDetailsResponse | null)[],
): { signUps: SignUpValue[]; pools: DraftPoolValue[] } {
  const signUps: SignUpValue[] = (coaches?.signups ?? []).map((entry) => ({
    id: entry.id ?? null,
    applicationId: entry.applicationId,
    intent: entry.intent ?? 'team',
    answers: (entry.answers ?? []).map((answer) => ({
      questionId: answer.questionId,
      label: answer.label,
      values: [...answer.values],
    })),
    teamId: entry.teamId ?? null,
    teamSlug: entry.teamSlug ?? null,
    logo: entry.logo ?? null,
    status: entry.status,
    departed: entry.departed ?? false,
    drop: entry.drop ?? null,
    background: entry.background ?? null,
    teamName: entry.teamName,
    coach: entry.name,
    profileId: entry.profileId,
    showdownName: entry.gameName,
    discordName: entry.discordName,
    timezone: entry.timezone,
    experience: entry.experience,
    signedUpAt: toLocalInput(entry.signedUpAt),
    discordConnected: entry.discordConnected ?? Boolean(entry.discordName),
  }));

  const detailBySlug = new Map(
    (coaches?.pools ?? []).map((entry, index) => [
      entry.poolSlug,
      details[index] ?? null,
    ]),
  );

  const pools: DraftPoolValue[] = (coaches?.pools ?? []).map((entry) => {
    const detail = detailBySlug.get(entry.poolSlug) ?? null;
    const members = signUps.filter(
      (signUp) =>
        !signUp.departed &&
        (coaches?.signups ?? []).find(
          (raw) => raw.applicationId === signUp.applicationId,
        )?.poolSlug === entry.poolSlug,
    );
    return {
      id: entry.poolSlug,
      slug: entry.poolSlug,
      name: detail?.poolName ?? entry.name,
      channelId: detail?.channelId ?? '',
      status: detail?.status ?? 'PRE_DRAFT',
      draftStart: toLocalInput(detail?.draftStart),
      draftEnd: toLocalInput(detail?.draftEnd),
      orderProgression: detail?.orderProgression ?? 'snake',
      sequentialTurns: detail?.sequentialTurns ?? true,
      pickTimerEnabled: detail ? !(detail.poolNoTimer ?? detail.noTimer) : true,
      pickTimerMinutes: secondsToMinutes(detail?.timerLength),
      useRandomSeeding: detail?.useRandomSeeding ?? true,
      orderRevealAt: toLocalInput(detail?.orderRevealAt),
      orderDrawnAt: detail?.orderDrawnAt ?? null,
      picksVisibleTo: detail?.picksVisibleTo ?? 'everyone',
      allowDuplicates: detail?.allowDuplicates ?? false,
      allowRemovals: detail?.allowRemovals ?? false,
      teams: orderMembers(members, detail?.teamOrder ?? []),
    };
  });

  return { signUps, pools };
}

function secondsToMinutes(seconds: number | undefined): number {
  if (!seconds) return DEFAULT_TIMER_MINUTES;
  return Math.max(1, Math.round(seconds / 60));
}

function orderMembers(
  members: SignUpValue[],
  teamOrder: readonly string[],
): string[] {
  const position = new Map(teamOrder.map((id, index) => [id, index]));
  return [...members]
    .sort((a, b) => {
      const left = a.teamId ? position.get(a.teamId) : undefined;
      const right = b.teamId ? position.get(b.teamId) : undefined;
      if (left == null && right == null) return 0;
      if (left == null) return 1;
      if (right == null) return -1;
      return left - right;
    })
    .map((entry) => entry.id)
    .filter((id): id is string => !!id);
}

function summariseRules(
  rules: League.RuleSection[] | null,
): ArtifactState['rules'] {
  const sections = rules ?? [];
  const wordCount = sections.reduce(
    (sum, section) =>
      sum + (section.body ?? '').trim().split(/\s+/).filter(Boolean).length,
    0,
  );
  return { sectionCount: sections.length, wordCount };
}

function countPendingReports(schedule: ScheduleResponse | null): number {
  if (!schedule?.rounds?.length) return 0;
  let count = 0;
  for (const round of schedule.rounds) {
    for (const stage of round.stages ?? []) {
      for (const matchup of stage.matchups ?? []) {
        if (
          matchup.report &&
          matchup.report.reviewer !== 'opponent' &&
          matchup.status !== 'approved'
        )
          count += 1;
      }
    }
  }
  return count;
}

function countPendingTrades(trades: TradesResponse | null): number {
  if (!trades?.rounds?.length) return 0;
  return trades.rounds.reduce(
    (sum, round) =>
      sum +
      round.trades.filter(
        (trade) => trade.status === 'PENDING' && !trade.awaitingTeamId,
      ).length,
    0,
  );
}

function countPokemon(tiers: LeagueTier[]): number {
  return tiers.reduce((sum, tier) => sum + (tier.pokemon?.length ?? 0), 0);
}

function tierListArtifact(
  settings: SettingsResponse,
  tierList: TierListResponse | null,
): TierListState {
  const tiers = (tierList?.tierList ?? []).map((tier) => ({
    id: tier.id ?? '',
    name: tier.name,
    cost: tier.cost ?? null,
    color: 'neutral',
  }));
  return {
    name: tierList?.name ?? null,
    slug: tierList?.meta?.slug ?? (settings.tierListId || null),
    format: tierList?.format ?? settings.format ?? '',
    ruleset: tierList?.ruleset ?? settings.ruleset ?? '',
    pokemonCount: countPokemon(tierList?.tierList ?? []),
    tiers,
    source: tierList ? 'custom' : null,
    meta: tierList?.meta ?? null,
  };
}

function summariseSchedule(
  schedule: ScheduleResponse | null,
): ArtifactState['schedule'] {
  if (!schedule?.rounds?.length) {
    return { stageCount: 0, roundCount: 0, matchupCount: 0, playedCount: 0 };
  }
  const stages = new Set<string>();
  let matchupCount = 0;
  let playedCount = 0;
  for (const round of schedule.rounds) {
    for (const stage of round.stages ?? []) {
      stages.add(stage.slug);
      matchupCount += stage.matchups?.length ?? 0;
      playedCount += (stage.matchups ?? []).filter(
        (matchup) => !!matchup.winner,
      ).length;
    }
  }
  return {
    stageCount: stages.size,
    roundCount: schedule.rounds.length,
    matchupCount,
    playedCount,
  };
}

function optional<T>(source: Observable<T>): Observable<T | null> {
  return source.pipe(catchError(() => of(null)));
}

export type DiscordTargetsState =
  | { status: 'idle' | 'loading' }
  | ({ status: 'ready' } & DiscordTargets)
  | { status: 'error'; message: string };

export type DiscordLink = {
  guildId: string;
  guildName: string | null;
  verified: boolean;
};

function discordLinkFrom(
  discord: DiscordSettingsResponse | undefined,
): DiscordLink | null {
  if (!discord?.guildId) return null;
  return {
    guildId: discord.guildId,
    guildName: discord.guildName ?? null,
    verified: !!discord.linkedAt,
  };
}

export type { PrizeShare, TierRequirement };
