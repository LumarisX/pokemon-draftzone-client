import { DraftPokemon } from '../drafts/draft.model';
import { Pokemon } from '@pdz/core/utils/pokemon';
import { Type } from '@pdz/shared/data';

export namespace League {
  export type PicksVisibleTo = 'everyone' | 'ownTeam';

  export type Team = {
    id: string;
    slug: string;
    name: string;
    coach: string;
    coachProfileId?: string;
    logo?: string;
  };

  export type LeagueTeam = {
    name: string;
    baseName?: string;
    id: string;
    slug: string;
    logo?: string;
    draft: LeaguePokemon[];
    picks: LeaguePokemon[][];
    isCoach: boolean;
    canEditTeam?: boolean;
    canManageTeam?: boolean;
    nameLocked?: boolean;
    coach: string;
    coachProfileId?: string;
    coachId?: string;
    gameName?: string;
    coachDiscordName?: string;
    pointTotal: number;
    picksHidden?: boolean;
    pickCount?: number;
    skipCount?: number;
    turnLength?: number;
    bankSeconds?: number;
    tournamentCompleted?: boolean;
    completedForMe?: boolean;
    dropped?: boolean;
    canLeave?: boolean;
    pool?: { poolSlug: string; name: string };
    record?: {
      wins: number;
      draws?: number;
      losses: number;
      points?: number;
      gameDiff: number;
      pokemonDiff: number;
    };
    diffMode?: 'game' | 'pokemon';
    timezone?: string;
  };

  export type LeaguePokemon = DraftPokemon & {
    tier: string;
    cost: number;
    missingFromTierList?: boolean;
    types?: Type[];
    addons?: string[];
    picker?: string;
    timestamp?: Date;
    snipes?: number;
    record?: {
      deaths: number;
      kills: number;
      brought: number;
    };
  };

  export type TieredPokemon = Pokemon & {
    tier: string;
    cost: number;
    tera?: boolean;
    missingFromTierList?: boolean;
  };

  export type MatchPokemonStats = {
    kills?: {
      direct?: number;
      indirect?: number;
      teammate?: number;
    };
    status: 'brought' | 'survived' | 'fainted';
  };

  export type MatchTeamStats = {
    [key: string]: MatchPokemonStats;
  };

  export type MatchupWinner =
    | 'side1'
    | 'side2'
    | 'draw'
    | 'side1ffw'
    | 'side2ffw'
    | 'dffl';

  export type MatchupSide = Omit<Team, 'id' | 'slug'> & {
    id: string | null;
    slug: string | null;
    from: { slug: string; label: string } | null;
    score: number;
    draft: DraftPokemon[];
  };

  export type Matchup = {
    id: string;
    slug: string;
    label?: string;
    team1: MatchupSide;
    team2: MatchupSide;
    matches: {
      link: string;
      team1: {
        team: MatchTeamStats;
        score: number;
        winner: boolean;
      };
      team2: {
        team: MatchTeamStats;
        score: number;
        winner: boolean;
      };
    }[];
    scheduledDate?: string | null;
    deadline?: string | null;
    ownDeadline?: boolean;
    late?: boolean;
    notes?: string;
    winner?: MatchupWinner;
    advances?: 'side1' | 'side2' | 'none' | null;
    walkover?: 'side1' | 'side2' | 'void' | null;
    feedsBracket?: boolean;
    status?: 'pending' | 'approved';
    report?: {
      submittedByName: string;
      submittedAt: string;
      score: { team1: number; team2: number };
      winner?: 'side1' | 'side2' | 'draw';
      forfeit?: boolean;
      notes?: string;
      reviewer?: ReportReviewer | null;
      dispute?: ReportDispute | null;
    };
  };

  export type ReportReviewer = 'opponent' | 'organizers';

  export type ReportDispute = { at: string; reason: string };

  export type MatchSettings = {
    chat: boolean;
    coachReporting: boolean;
    opponentApproval: boolean;
    requireReplays: boolean;
  };

  export type TradeApprover = 'organizers' | 'coaches';

  export type TradeSettings = {
    teams: boolean;
    freeAgents: boolean;
    approvedBy: TradeApprover;
  };

  export type Stage = {
    _id: string;
    slug: string;
    name: string;
    matchups: Matchup[];
  };

  export type ScheduleRound = {
    _id: string;
    name: string;
    matchDeadline?: string | null;
    stages: {
      _id: string;
      slug: string;
      name: string;
      type: string;
      matchups: Matchup[];
    }[];
  };
  export type RuleTopic =
    'format' | 'draft' | 'matches' | 'trades' | 'standings' | 'prizes';

  export type RuleSection = {
    title: string;
    body: string;
    topic?: RuleTopic;
  };

  export type DraftRound = {
    teamName: string;
    status?: string;
    pokemon?: Pokemon;
  }[];

  export type SignUpStatus =
    | 'approved'
    | 'pending'
    | 'waitlisted'
    | 'denied'
    | 'dropped';

  export type LeagueOrganizer = {
    sub: string;
    name: string;
    profileId?: string;
    isOwner: boolean;
    isYou: boolean;
  };

  export type OrganizerInvite = {
    id: string;
    createdAt: string | null;
    expiresAt: string;
  };

  export type LeagueOrganizers = {
    canEdit: boolean;
    organizers: LeagueOrganizer[];
    invites: OrganizerInvite[];
  };

  export type CreatedOrganizerInvite = LeagueOrganizers & {
    created: { id: string; token: string };
  };

  export type OrganizerInvitePreview = {
    leagueName: string;
    expiresAt: string;
    alreadyOrganizer: boolean;
  };

  export type LeagueSignUp = {
    id?: string;
    applicationId: string;
    intent?: 'team' | 'sub';
    answers?: { questionId: string; label: string; values: string[] }[];
    teamId?: string;
    teamSlug?: string;
    name: string;
    profileId?: string;
    gameName: string;
    discordName: string;
    timezone: string;
    experience: string;
    dropped?: string;
    status: SignUpStatus;
    drop?: TeamDrop;
    background?: CoachBackground | null;
    departed?: boolean;
    teamName: string;
    logo?: string;
    signedUpAt: Date;
    poolSlug?: string;
    discordConnected?: boolean;
    hasValidTeam?: boolean;
  };

  export type DraftPick = {
    pokemon: LeaguePokemon;
    timestamp: Date;
    picker: string;
  };

  export type DraftTeam = {
    id: string;
    name: string;
    draft: DraftPick[];
  };

  export type StandingOutcome = 'w' | 'd' | 'l' | 't' | 'ff';

  export type StandingResult = {
    outcome: StandingOutcome;
    score: number;
    for?: number;
    against?: number;
    matchupSlug?: string;
    opponent?: { name: string; teamSlug: string; logo?: string };
  } | null;

  export type TeamStandingData = {
    name: string;
    results: StandingResult[];
    coach: string;
    coaches?: string[];
    streak: number;
    direction?: number;
    wins: number;
    draws?: number;
    losses: number;
    points?: number;
    gameDiff: number;
    pokemonDiff: number;
    logo?: string;
    id: string;
    teamSlug?: string;
  };

  export type Tiebreaker =
    | 'headToHead'
    | 'gameDiff'
    | 'pokemonDiff'
    | 'strengthOfSchedule'
    | 'laterDraftPosition';

  export type StandingsRules = {
    points: { win: number; draw: number; loss: number };
    tiebreakers: Tiebreaker[];
  };

  export type TeamStandingsTable = {
    diffMode: 'game' | 'pokemon';
    rules?: StandingsRules;
    teams: TeamStandingData[];
  };

  export type PokemonStanding = Pokemon<{
    direction?: number;
    coach: string;
    teamName: string;
    teamId?: string;
    teamSlug?: string;
    logo?: string;
    record: {
      brought: number;
      kills: number;
      deaths: number;
      diff: number;
    };
    rounds?: (PokemonRoundStat | null)[];
    tier?: string;
    tierRank?: number;
  }>;

  export type PokemonRoundStat = {
    games: number;
    kills: number;
    deaths: number;
    matchupSlug?: string;
    opponent?: string;
  };

  export type StandingsCut = { after: number; label: string };

  export type StandingsFilter = {
    value: string;
    label: string;
    type?: string;
    cuts?: StandingsCut[];
  };

  export type StandingsResponse = {
    filters: StandingsFilter[];
    rounds?: { name: string }[];
    views: Record<string, StandingsView>;
  };

  export type StandingsView = {
    teamStandings: TeamStandingsTable;
    pokemonStandings: PokemonStanding[];
  };

  export type SignUpQuestionType =
    | 'short'
    | 'long'
    | 'choice'
    | 'multi'
    | 'boolean';

  export type SignUpQuestion = {
    id: string;
    label: string;
    help?: string;
    type: SignUpQuestionType;
    options: string[];
    required: boolean;
    maxLength?: number;
    dependsOn?: { questionId: string; equals: string };
  };

  export type SignUpAnswer = { questionId: string; values: string[] };

  export type SignUpAccessMode = 'open' | 'invite' | 'closed';

  export type PoolStatus = 'PRE_DRAFT' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';

  export type PoolTeamRef = {
    id: string;
    slug: string;
    name: string;
    logo?: string;
  };

  export type StuckTeam = { teamId: string; reason: string };

  export type PoolOverview = {
    poolSlug: string;
    name: string;
    status: PoolStatus;
    sequentialTurns: boolean;
    picksHidden: boolean;
    teamCount: number;
    rounds: number;
    progress?: { done: number; total: number };
    currentRound?: number;
    onTheClock?: PoolTeamRef;
    owedPicks?: { team: PoolTeamRef; count: number }[];
    stuckTeams?: { team: PoolTeamRef; reason: string }[];
    skipTime?: string;
    noTimer: boolean;
    draftStart?: string;
    completedAt?: string;
    yourTeam?: PoolTeamRef;
    yourPickIn?: number;
    recentPicks: {
      pokemon: { id: string; name: string };
      team: PoolTeamRef;
      round: number;
      timestamp: string;
    }[];
    pace: {
      medianPickSeconds?: number;
      snipes?: number;
    };
  };

  export type LeagueInfo = {
    name: string;
    tournamentSlug: string;
    description?: string;
    format: string;
    ruleset: string;
    platforms?: string[];
    signUpDeadline: Date;
    draftStart?: Date;
    draftEnd?: Date;
    seasonStart?: Date;
    seasonEnd?: Date;
    completedAt?: string | null;
    phase?: TournamentLifecyclePhase;
    signUpOpen?: boolean;
    subSignUpOpen?: boolean;
    signUpMode?: 'team' | 'sub' | 'closed';
    logo?: string;
    pools: { name: string; poolSlug: string }[];
    discord?: string;
    tierListId?: string;
    draftCount?: { min: number; max: number };
    pointTotal?: number;
    signUpAccess?: SignUpAccessMode;
    requireDiscord?: boolean;
    signUpQuestions?: SignUpQuestion[];
  };

  export type TournamentSummary = {
    phase: 'upcoming' | 'drafting' | 'season' | 'completed';
    status: DirectoryStatus;
    announced: boolean;
    teamSlug: string | null;
    applied: boolean;
    champion: SeasonTeam | null;
    name: string;
    tournamentSlug: string;
    description?: string;
    format: string | null;
    ruleset: string | null;
    signUpDeadline: Date;
    draftStart?: Date;
    draftEnd?: Date;
    seasonStart?: Date;
    seasonEnd?: Date;
    logo?: string;
    discord?: string;
    completedAt?: string | null;
  };

  export type SeasonMvp = { id: string; name: string; kills: number };

  export type SkipPenalty = 'none' | 'three-quarters' | 'half';

  export type PauseMode = 'off' | 'fixed' | 'per-coach';

  export type PauseHours = {
    mode: PauseMode;
    start: string;
    end: string;
    timezone?: string;
  };

  export type ClockMode = 'turn' | 'bank' | 'none';

  export type TimeoutAction = 'skip' | 'wait';

  export type BankRules = {
    start: number;
    perPick: number;
    max?: number;
    turnLimit?: number;
  };

  export type BankRulesChange = {
    start?: number;
    perPick?: number;
    max?: number | null;
    turnLimit?: number | null;
  };

  export type AutoStart = {
    drafts: boolean;
    rounds: boolean;
    roundsEarly: boolean;
  };

  export type DraftClock = {
    mode?: ClockMode;
    onTimeout?: TimeoutAction;
    skipPenalty: SkipPenalty;
    penaltyWearsOff: boolean;
    pauseHours?: PauseHours;
    bank?: BankRules;
  };

  export type DraftClockChange = Partial<Omit<DraftClock, 'bank'>> & {
    bank?: BankRulesChange;
  };

  export type ClockInterval = { start: string; end: string };

  export type TournamentLifecyclePhase =
    | 'setup'
    | 'signups'
    | 'roster-locked'
    | 'drafting'
    | 'matches'
    | 'completed';

  export type PhaseTransition =
    | 'open-signups'
    | 'return-to-setup'
    | 'lock-roster'
    | 'unlock-roster'
    | 'complete';

  export type UnresolvedMatchup = {
    slug: string;
    round: string | null;
    teams: [string, string];
  };

  export type FinalPlacement = {
    teamSlug: string;
    name: string;
    logo: string | null;
    coach: string | null;
    placement: number;
    label: string | null;
    champion: boolean;
    wins: number | null;
    losses: number | null;
    draws: number | null;
    mvp: SeasonMvp | null;
    top?: SeasonMvp[];
  };

  export type FinalResults = {
    name: string;
    logo: string | null;
    completedAt: string | null;
    phase: TournamentLifecyclePhase;
    hasBracket: boolean;
    unresolved: UnresolvedMatchup[];
    pendingReports: number;
    results: (FinalPlacement & {
      of: number;
      crowd?: { rank: number; of: number } | null;
    })[];
  };

  export type HallOfFameSeason = {
    tournamentSlug: string;
    name: string;
    logo: string | null;
    format: string | null;
    ruleset: string | null;
    completedAt: string;
    organizers?: string[];
    teamCount: number;
    places: FinalPlacement[];
  };

  export type AchievementRarity = 'bronze' | 'silver' | 'gold' | 'platinum';

  export type AchievementDefinition = {
    id: string;
    name: string;
    icon: string;
    hidden: boolean;
    tiers: { rarity: AchievementRarity; count: number; hint: string; hidden?: boolean }[];
  };

  export type AchievementProgress = AchievementDefinition & {
    rarity: AchievementRarity | null;
    tier: number;
    count: number;
    next: number | null;
    earnedAt: string | null;
  };

  export type TeamAchievements = {
    final: boolean;
    achievements: AchievementProgress[];
  };

  export type EarnedAchievement = {
    achievementId: string;
    rarity: AchievementRarity;
    tier: number;
    count: number;
    earnedAt: string | null;
    tournamentSlug: string;
    tournamentName: string;
    completed: boolean;
    team: SeasonTeam;
  };

  export type SeasonTeam = {
    teamSlug: string;
    name: string;
    logo: string | null;
    coach: string | null;
  };

  export type HallOfFame = {
    name: string;
    leagueSlug: string;
    logo: string | null;
    seasons: HallOfFameSeason[];
    achievements: {
      catalog: AchievementDefinition[];
      earned: EarnedAchievement[];
    };
  };

  export type LeagueSummary = {
    name: string;
    leagueSlug: string;
    description?: string;
    logo?: string;
    tournaments: TournamentSummary[];
    isOwner: boolean;
    deletion?: Deletion | null;
    role: LeagueRole | null;
    newTournamentDefaults: NewTournamentDefaults | null;
    hosting: HostingAccess | null;
  };

  export type HostingAccess = {
    canHost: boolean;
    canCreateTournament: boolean;
    reason: 'restricted' | 'limit' | null;
  };

  export type NewTournamentDefaults = {
    copyFrom: { tournamentSlug: string; name: string } | null;
    tierLists: TierListSource[];
  };

  export type TierListSource = {
    tournamentSlug: string;
    name: string;
    format: string | null;
    ruleset: string | null;
  };

  export type LeagueRole = 'owner' | 'organizer';

  export type Deletion = { allowed: boolean; reason: string | null };

  export type TeamDrop = {
    source: 'coach' | 'organizer';
    reason: string | null;
  };

  export type CoachDropEntry = {
    leagueName: string;
    tournamentName: string | null;
    phase: TournamentLifecyclePhase | null;
    source: 'coach' | 'organizer' | null;
    reason: string | null;
    droppedAt: string | null;
  };

  export type CoachBackground = {
    status: 'new' | 'new-here' | 'returning';
    here: {
      seasons: number;
      last: {
        tournamentName: string;
        tournamentSlug: string;
        leagueSlug: string;
        teamName: string;
        teamSlug: string;
        inProgress: boolean;
        dropped: boolean;
        placement: { placement: number; of: number; champion: boolean } | null;
        record: { wins: number; losses: number; draws: number } | null;
      } | null;
    };
    elsewhere: {
      seasons: number;
      leagues: number;
      wins: number;
      losses: number;
      titles: number;
      best: { placement: number; of: number } | null;
    };
    drops: {
      count: number;
      of: number;
      flagged: boolean;
      entries: CoachDropEntry[];
    };
  };

  export type OwnedLeagues = {
    leagues: OwnedLeague[];
  };

  export type LeagueCapabilities = {
    canCreateLeague: boolean;
    reason: 'restricted' | null;
  };

  export type OwnedLeague = {
    name: string;
    leagueSlug: string;
    logo?: string;
    role: LeagueRole;
    canCreateTournament: boolean;
  };

  export type CreateLeaguePayload = {
    name: string;
    description?: string;
  };

  export type UpdateLeaguePayload = {
    name?: string;
    description?: string;
    logo?: string | null;
  };

  export type DirectoryStatus =
    | 'signups'
    | 'drafting'
    | 'season'
    | 'upcoming'
    | 'between';

  export type DirectoryTournament = {
    name: string;
    tournamentSlug: string;
    format: string | null;
    ruleset: string | null;
    platforms?: string[];
    status: DirectoryStatus;
    signUpDeadline: string | null;
    draftStart: string | null;
    teamSlug: string | null;
    applied: boolean;
  };

  export type DirectoryLeague = {
    name: string;
    leagueSlug: string;
    description: string | null;
    logo: string | null;
    status: DirectoryStatus;
    role: LeagueRole | null;
    tournaments: DirectoryTournament[];
  };

  export type CreateTournamentPayload = {
    name: string;
    copyFrom?: string;
    tierListFrom?: string | null;
    tierListSlug?: string;
    organizersCanEditTierList?: boolean;
  };

  export type CoachProfile = {
    name: string;
    coachProfileId?: string;
    gameName: string;
    discordName: string;
    timezone: string;
    teamName: string;
    status: string;
    canRejoin?: boolean;
    logo?: string;
    signedUpAt: Date;
    teamId?: string;
    teamSlug?: string;
    pool?: { poolSlug: string; name: string } | null;
    inDiscordServer: boolean;
  };

  export type SignUpResult = {
    message: string;
    applicationId: string;
    tournamentId: string;
    status: SignUpStatus;
  };

  export type StageType =
    | 'round-robin'
    | 'single-elimination'
    | 'double-elimination'
    | 'swiss'
    | 'custom';

  export type StageSummary = {
    _id: string;
    slug: string;
    name: string;
    type: string;
    order: number;
    public: boolean;
  };
}

export type TradePokemon = Pokemon & {
  cost?: number;
  tier?: string;
  tera?: boolean;
  missingFromTierList?: boolean;
};

export type TradeParticipant = {
  team?: League.Team;
  pokemon: TradePokemon[];
  tradePoints?: number;
};

export type TradeStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type SelectedTradePokemon = { id: string; tera: boolean };

export type TradeSide = {
  team?: string;
  pokemon: SelectedTradePokemon[];
  tradePoints?: number;
};

export type TradeData = {
  side1: TradeSide;
  side2: TradeSide;
  roundIndex: number;
  asCoach?: boolean;
};

export type TradeLog = {
  id?: string;
  activeRound: number;
  side1: TradeParticipant;
  side2: TradeParticipant;
  timestamp: Date;
  status: TradeStatus;
  awaitingTeamId?: string | null;
};
