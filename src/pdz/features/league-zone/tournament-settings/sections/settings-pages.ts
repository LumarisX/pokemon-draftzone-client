import { SETTINGS_NODES, SettingsAnchor } from '../settings-schema';

export type SettingsPageId =
  'general' | 'signup' | 'draft' | 'season' | 'discord' | 'manage';

export const SETTINGS_PAGES: readonly { id: SettingsPageId; label: string }[] =
  [
    { id: 'general', label: 'General' },
    { id: 'signup', label: 'Sign-Ups' },
    { id: 'draft', label: 'Draft' },
    { id: 'season', label: 'Season' },
    { id: 'discord', label: 'Discord' },
    { id: 'manage', label: 'Manage' },
  ];

const PAGE_OF_ANCHOR: Record<SettingsAnchor, SettingsPageId> = {
  general: 'general',
  signup: 'signup',
  draft: 'draft',
  clock: 'draft',
  pools: 'draft',
  dates: 'draft',
  season: 'season',
  standings: 'season',
  notifications: 'discord',
  organizers: 'manage',
  completion: 'manage',
  delete: 'manage',
};

const PAGE_OF_NODE: Partial<Record<string, SettingsPageId>> = {
  'general.discord': 'discord',
  'draft.trades': 'season',
};

export function pageForAnchor(
  anchor: string | null | undefined,
): SettingsPageId {
  const page = SETTINGS_PAGES.find(({ id }) => id === anchor);
  return page?.id ?? PAGE_OF_ANCHOR[anchor as SettingsAnchor] ?? 'general';
}

export function pageForNode(nodeId: string): SettingsPageId {
  const own = PAGE_OF_NODE[nodeId];
  if (own) return own;
  if (nodeId.startsWith('pool.')) return 'draft';
  const node = SETTINGS_NODES.find(({ id }) => id === nodeId);
  return pageForAnchor(node?.section);
}

const PAGE_OF_KEY = new Map<string, SettingsPageId>(
  SETTINGS_NODES.flatMap(({ id, keys }) =>
    keys.map((key) => [key, pageForNode(id)] as const),
  ),
);

export function pageForKey(key: string): SettingsPageId {
  return PAGE_OF_KEY.get(key) ?? 'general';
}

export function pageForPoolKey(key: string): SettingsPageId {
  return key === 'channelId' ? 'discord' : 'draft';
}
