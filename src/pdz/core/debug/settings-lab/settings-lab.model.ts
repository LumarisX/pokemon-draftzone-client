import { discordInviteUrl } from '@pdz/features/league-zone/league.util';
import {
  SettingsValue,
  questionError,
  sectionById,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';

export { questionError };
export * from '@pdz/features/league-zone/tournament-settings/sections/settings-model';

export type LabSectionId =
  'general' | 'signup' | 'draft' | 'season' | 'discord' | 'manage';

export const LAB_SECTIONS: readonly { id: LabSectionId; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'signup', label: 'Sign-Ups' },
  { id: 'draft', label: 'Draft' },
  { id: 'season', label: 'Season' },
  { id: 'discord', label: 'Discord' },
  { id: 'manage', label: 'Manage' },
];

export type LabStage = 'before' | 'drafting' | 'results';

export type LabLockId = 'tierList' | 'roster' | 'standings' | 'trades';

export type LabLock = {
  label: string;
  unlockTitle: string;
  unlockMessage: string;
};

export const LAB_LOCKS: Record<LabLockId, LabLock> = {
  tierList: {
    label: 'Unlock Tier List',
    unlockTitle: 'Unlock the Tier List?',
    unlockMessage:
      'The draft has started. Costs, tiers and legality are recalculated for every team as soon as you save. A roster that was legal can stop being legal.',
  },
  roster: {
    label: 'Unlock Roster',
    unlockTitle: 'Unlock Roster Rules?',
    unlockMessage:
      'The draft has started. Changes apply to every team as soon as you save. A roster that was legal can stop being legal.',
  },
  standings: {
    label: 'Unlock Standings',
    unlockTitle: sectionById('standings').lock!.unlockTitle,
    unlockMessage: sectionById('standings').lock!.unlockMessage,
  },
  trades: {
    label: 'Unlock Trades',
    unlockTitle: 'Unlock Trade Rules?',
    unlockMessage:
      'The draft has started. Changes apply to every team as soon as you save.',
  },
};

export const GENERAL_KEYS: ReadonlySet<keyof SettingsValue> = new Set([
  'name',
  'description',
  'logo',
  'platforms',
  'visibility',
  'advertised',
  'prizeSplit',
]);

export const DISCORD_KEYS: ReadonlySet<keyof SettingsValue> = new Set([
  'discord',
  'discordGuildId',
  'discordSignUpChannelId',
  'discordCoachRoleId',
  'discordAutoGrantCoachRole',
]);

export const SIGNUP_KEYS: ReadonlySet<keyof SettingsValue> = new Set([
  'signUpAccess',
  'signUpDeadline',
  'maxTeamsEnabled',
  'maxTeams',
  'requireDiscord',
  'signUpQuestions',
]);

export type GeneralErrors = {
  name?: string;
  prizes?: string;
};

export function generalErrors(value: SettingsValue): GeneralErrors {
  const total = value.prizeSplit.reduce(
    (sum, { percent }) => sum + percent,
    0,
  );
  return {
    ...(!value.name.trim() && { name: 'Enter a name.' }),
    ...(value.prizeSplit.length &&
      total !== 100 && {
        prizes: `These add up to ${total}%, not 100%.`,
      }),
  };
}

export type SignUpErrors = { deadline?: string; questions?: string };

export function signUpErrors(value: SettingsValue): SignUpErrors {
  return {
    ...(value.signUpAccess !== 'closed' &&
      !value.signUpDeadline && { deadline: 'Set a deadline.' }),
    ...(value.signUpQuestions.some(questionError) && {
      questions: 'Finish your questions.',
    }),
  };
}

export type DiscordErrors = { invite?: string };

export function discordErrors(value: SettingsValue): DiscordErrors {
  return value.discord.trim() && !discordInviteUrl(value.discord)
    ? { invite: 'Enter a Discord invite link.' }
    : {};
}

export const SIGN_UP_CHANNEL = 'sign-ups';

type SampleTarget = {
  id: string;
  name: string;
  category?: string;
  blocked?: string;
};

export const SAMPLE_CHANNELS: readonly SampleTarget[] = [
  { id: 'c1', name: 'announcements', category: 'League' },
  { id: 'c2', name: 'sign-ups', category: 'League' },
  { id: 'c3', name: 'draft-picks', category: 'Draft' },
  { id: 'c4', name: 'draft-chat', category: 'Draft' },
  {
    id: 'c5',
    name: 'staff',
    category: 'Private',
    blocked: "The bot can't post here",
  },
];

export const SAMPLE_ROLES: readonly SampleTarget[] = [
  { id: 'r1', name: 'Coach' },
  { id: 'r2', name: 'Member' },
  { id: 'r3', name: 'Moderator', blocked: 'Has moderator permissions' },
];
