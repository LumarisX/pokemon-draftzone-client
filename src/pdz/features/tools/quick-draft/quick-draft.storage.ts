import { safeStorage } from '@pdz/core/utils/storage';
import {
  DEFAULT_SETTINGS,
  QuickDraftPokemon,
  QuickDraftSettings,
} from './quick-draft.model';

const SETTINGS_KEY = 'quick-draft-settings';
const SOLO_KEY = 'quick-draft-solo';
const SEATS_KEY = 'quick-draft-seats';
const NAME_KEY = 'quick-draft-name';
const STATS_KEY = 'quick-draft-stats';
const MAX_SEATS = 10;

export type SoloDraft = {
  settings: QuickDraftSettings;
  team: QuickDraftPokemon[];
  options: QuickDraftPokemon[];
  seen: string[];
  rerolls: number;
  finished: boolean;
};

type Seat = { code: string; token: string };

function isSettings(value: QuickDraftSettings | null | undefined): boolean {
  return (
    !!value &&
    typeof value.ruleset === 'string' &&
    typeof value.format === 'string' &&
    Array.isArray(value.tiers)
  );
}

function seats(): Seat[] {
  const saved = safeStorage.getJson<Seat[]>(SEATS_KEY);
  return Array.isArray(saved) ? saved : [];
}

export const quickDraftStorage = {
  settings(): QuickDraftSettings {
    const saved = safeStorage.getJson<QuickDraftSettings>(SETTINGS_KEY);
    return isSettings(saved)
      ? { ...DEFAULT_SETTINGS, ...saved }
      : DEFAULT_SETTINGS;
  },

  saveSettings(settings: QuickDraftSettings): void {
    safeStorage.setJson(SETTINGS_KEY, settings);
  },

  solo(): SoloDraft | null {
    const saved = safeStorage.getJson<SoloDraft>(SOLO_KEY);
    const usable =
      isSettings(saved?.settings) &&
      Array.isArray(saved?.team) &&
      Array.isArray(saved?.options) &&
      Array.isArray(saved?.seen);
    return usable ? saved : null;
  },

  saveSolo(draft: SoloDraft): void {
    safeStorage.setJson(SOLO_KEY, draft);
  },

  clearSolo(): void {
    safeStorage.remove(SOLO_KEY);
  },

  token(code: string): string | undefined {
    return seats().find((seat) => seat.code === code)?.token;
  },

  saveToken(code: string, token: string): void {
    const others = seats().filter((seat) => seat.code !== code);
    safeStorage.setJson(
      SEATS_KEY,
      [{ code, token }, ...others].slice(0, MAX_SEATS),
    );
  },

  clearToken(code: string): void {
    safeStorage.setJson(
      SEATS_KEY,
      seats().filter((seat) => seat.code !== code),
    );
  },

  showsStats(): boolean {
    return safeStorage.get(STATS_KEY) === 'true';
  },

  saveShowsStats(shows: boolean): void {
    safeStorage.set(STATS_KEY, String(shows));
  },

  name(): string {
    return safeStorage.get(NAME_KEY) ?? '';
  },

  saveName(name: string): void {
    safeStorage.set(NAME_KEY, name);
  },
};
