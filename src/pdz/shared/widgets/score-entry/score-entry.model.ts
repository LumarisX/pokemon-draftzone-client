export type ScoreEntrySide = 'side1' | 'side2';

export type ScoreEntryStatus = 'brought' | 'survived' | 'fainted';

export type ScoreEntryWarningGroup = {
  where: string;
  messages: string[];
};

export type ScoreEntryReplayPokemon = {
  id: string;
  formes?: string[];
  kills?: Partial<Record<'direct' | 'indirect' | 'teammate', number>>;
  status?: ScoreEntryStatus;
};

export type ScoreEntryReplayPlayer = {
  win: boolean;
  team: ScoreEntryReplayPokemon[];
};

const SCORE_ENTRY_SIDES: readonly ScoreEntrySide[] = ['side1', 'side2'];

export function scoreEntryOrder(
  viewerSide: ScoreEntrySide | null | undefined,
): readonly ScoreEntrySide[] {
  return viewerSide === 'side2' ? ['side2', 'side1'] : SCORE_ENTRY_SIDES;
}

const REPLAY_URL_PATTERN = /^replay\.pokemonshowdown\.com\/.+$/i;

export function isReplayUrl(url: string): boolean {
  return REPLAY_URL_PATTERN.test(url.trim().replace(/^https?:\/\//i, ''));
}

export function toReplayLink(url: string): string | undefined {
  const bare = url.trim().replace(/^https?:\/\//i, '');
  return bare ? `https://${bare}` : undefined;
}
