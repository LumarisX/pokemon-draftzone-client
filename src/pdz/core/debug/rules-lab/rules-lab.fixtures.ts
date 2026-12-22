import {
  DraftPoolValue,
  SettingsValue,
  SignUpValue,
  TierListState,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { EMPTY_SETTINGS } from '@pdz/features/league-zone/tournament-settings/tournament-settings.store';
import { RuleSection } from './rules-lab.types';

type SampleTier = {
  id: string;
  name: string;
  cost: number;
  pokemon: { id: string; name: string }[];
};

export type SampleList = {
  name: string;
  format: string;
  ruleset: string;
  tiers: SampleTier[];
  preset: Partial<SettingsValue>;
};

export type SampleListId = 'points' | 'tiers';

const tier = (
  name: string,
  cost: number,
  pokemon: Record<string, string>,
): SampleTier => ({
  id: `tier-${name}`,
  name,
  cost,
  pokemon: Object.entries(pokemon).map(([id, label]) => ({ id, name: label })),
});

export const SAMPLE_LISTS: Record<SampleListId, SampleList> = {
  points: {
    name: 'Sample Points List',
    format: 'Singles',
    ruleset: 'Paldea Dex',
    tiers: [
      tier('20', 20, {
        dragapult: 'Dragapult',
        ironvaliant: 'Iron Valiant',
        palafin: 'Palafin',
      }),
      tier('16', 16, {
        archaludon: 'Archaludon',
        dragonite: 'Dragonite',
        ragingbolt: 'Raging Bolt',
        roaringmoon: 'Roaring Moon',
      }),
      tier('12', 12, {
        deoxysdefense: 'Deoxys-Defense',
        goodrahisui: 'Goodra-Hisui',
        tyranitar: 'Tyranitar',
        ironcrown: 'Iron Crown',
      }),
      tier('9', 9, {
        meloetta: 'Meloetta',
        cobalion: 'Cobalion',
        mesprit: 'Mesprit',
        regidrago: 'Regidrago',
      }),
      tier('5', 5, {
        glastrier: 'Glastrier',
        regirock: 'Regirock',
        virizion: 'Virizion',
        electivire: 'Electivire',
      }),
      tier('1', 1, {
        sliggoo: 'Sliggoo',
        arctibax: 'Arctibax',
        brionne: 'Brionne',
        dartrix: 'Dartrix',
      }),
    ],
    preset: {
      draftCountMin: 10,
      draftCountMax: 12,
      pointTotalEnabled: true,
      pointTotal: 95,
      tierRequirements: [],
    },
  },
  tiers: {
    name: 'Sample Tiers List',
    format: 'VGC',
    ruleset: 'Gen9 NatDex',
    tiers: [
      tier('S', 0, {
        castform: 'Castform',
        dartrix: 'Dartrix',
        drizzile: 'Drizzile',
        linoone: 'Linoone',
      }),
      tier('A', 0, {
        poipole: 'Poipole',
        watchog: 'Watchog',
        dewott: 'Dewott',
        bibarel: 'Bibarel',
      }),
      tier('B', 0, {
        carkol: 'Carkol',
        vanillish: 'Vanillish',
        ledian: 'Ledian',
        onix: 'Onix',
      }),
      tier('C', 0, {
        wobbuffet: 'Wobbuffet',
        swadloon: 'Swadloon',
        nosepass: 'Nosepass',
        litleo: 'Litleo',
      }),
      tier('D', 0, {
        cosmoem: 'Cosmoem',
        unown: 'Unown',
        eevee: 'Eevee',
        vanillite: 'Vanillite',
      }),
    ],
    preset: {
      draftCountMin: 11,
      draftCountMax: 11,
      pointTotalEnabled: false,
      tierRequirements: [2, 2, 3, 3, 1].map((required, index) => ({
        tierId: `tier-${'SABCD'[index]}`,
        required,
        max: null,
      })),
    },
  },
};

export const SAMPLE_SETTINGS: SettingsValue = {
  ...EMPTY_SETTINGS,
  name: 'Sample Tournament',
  draftCountMin: 10,
  draftCountMax: 12,
  tradePointLimitEnabled: true,
  tradePointLimit: 7,
  pauseTimezone: 'America/New_York',
  forfeitGameDiff: 1,
  forfeitPokemonDiff: 2,
  prizeSplit: [
    { place: 1, percent: 70 },
    { place: 2, percent: 30 },
  ],
};

export const SAMPLE_TRADE_DEADLINE = {
  round: 'Week 5',
  closes: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
};

export const NO_TIER_LIST: TierListState = {
  name: null,
  slug: null,
  format: '',
  ruleset: '',
  pokemonCount: 0,
  tiers: [],
  source: null,
};

export const SAMPLE_TEAMS: SignUpValue[] = [
  'Castelia City Cubs',
  'Pallet Town Tauros',
  'Lumiose Litleos',
  'Goldenrod Geodudes',
].map((teamName, index) => ({
  id: `team-${index}`,
  applicationId: `team-${index}`,
  intent: 'team',
  answers: [],
  teamId: `team-${index}`,
  teamSlug: null,
  logo: null,
  status: 'approved',
  departed: false,
  teamName,
  coach: `Coach ${index + 1}`,
  showdownName: '',
  discordName: '',
  timezone: '',
  experience: '',
  signedUpAt: '',
  discordConnected: false,
  inDiscordServer: false,
  hasDiscordRole: false,
}));

export function samplePool(
  id: string,
  name: string,
  teams: string[] = [],
): DraftPoolValue {
  return {
    id,
    name,
    slug: id,
    channelId: '',
    status: 'PRE_DRAFT',
    draftStart: '',
    draftEnd: '',
    orderProgression: 'snake',
    sequentialTurns: true,
    pickTimerEnabled: true,
    pickTimerMinutes: 240,
    useRandomSeeding: true,
    orderRevealAt: '',
    orderDrawnAt: null,
    picksVisibleTo: 'everyone',
    allowDuplicates: false,
    allowRemovals: false,
    teams,
  };
}

export const SAMPLE_RULES: RuleSection[] = [
  {
    title: 'Draft',
    topic: 'draft',
    body: '- Be in the Discord when your pool opens.\n- Ping an organizer if you need someone to pick for you.',
  },
  {
    title: 'Battle Rules',
    topic: 'battles',
    body: '- Play your match within the week.\n- Save every replay.',
  },
  {
    title: 'Conduct',
    body: 'Be kind to your opponents and settle disputes with an organizer.',
  },
];
