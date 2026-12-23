import { isReservedTierName } from '../tier-list/tier-list.utils';
import { ClientTier, ClientTierPayload, ClientTierPokemon } from '../tier-list.service';
import {
  ImportEntry,
  ImportPreview,
  LeagueTier,
  MatchOption,
  TierPokemon,
} from '../tier-list.model';

export type Resolution = MatchOption[] | 'skip' | null;

export type TierDraft = {
  name: string;
  cost: number | null;
  banned: boolean;
  skip: boolean;
};

export type ImportRow = {
  key: string;
  tierIndex: number;
  entry: ImportEntry;
};

export type PlacedPokemon = {
  id: string;
  name: string;
  note?: string;
  tierIndex: number;
};

export function rowKey(tierIndex: number, entryIndex: number): string {
  return `${tierIndex}:${entryIndex}`;
}

export function allRows(preview: ImportPreview): ImportRow[] {
  return preview.tiers.flatMap((tier, tierIndex) =>
    tier.entries.map((entry, entryIndex) => ({
      key: rowKey(tierIndex, entryIndex),
      tierIndex,
      entry,
    })),
  );
}

export function initialResolutions(preview: ImportPreview): Map<string, Resolution> {
  const resolutions = new Map<string, Resolution>();
  for (const row of allRows(preview))
    resolutions.set(
      row.key,
      row.entry.match.status === 'matched' ? row.entry.match.pokemon : null,
    );
  return resolutions;
}

export function initialTiers(preview: ImportPreview): TierDraft[] {
  return preview.tiers.map((tier) => ({
    name: tier.name,
    cost: tier.cost ?? null,
    banned: tier.banned,
    skip: tier.untiered,
  }));
}

function noteFor(entry: ImportEntry): string | undefined {
  const parts = [entry.note, ...(entry.addons ?? [])].filter(Boolean);
  return parts.length ? parts.join(' · ') : undefined;
}

export function placements(
  preview: ImportPreview,
  tiers: TierDraft[],
  resolutions: Map<string, Resolution>,
  duplicateWinners: Map<string, number>,
): { placed: PlacedPokemon[]; skipped: string[] } {
  const placed = new Map<string, PlacedPokemon>();
  const skipped: string[] = [];

  for (const row of allRows(preview)) {
    const draft = tiers[row.tierIndex];
    if (!draft || draft.skip) continue;
    const resolution = resolutions.get(row.key);
    if (!resolution || resolution === 'skip') {
      if (!resolution) skipped.push(row.entry.text);
      continue;
    }
    for (const option of resolution) {
      const winner = duplicateWinners.get(option.id);
      if (winner !== undefined && winner !== row.tierIndex) continue;
      if (placed.has(option.id)) continue;
      placed.set(option.id, {
        id: option.id,
        name: option.name,
        note: noteFor(row.entry),
        tierIndex: row.tierIndex,
      });
    }
  }
  return { placed: [...placed.values()], skipped };
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function reservedTierNames(tiers: TierDraft[]): string[] {
  return tiers
    .filter((draft) => !draft.skip && !draft.banned && isReservedTierName(draft.name))
    .map((draft) => draft.name.trim());
}

function existingPokemon(pokemon: TierPokemon): ClientTierPokemon {
  return {
    id: pokemon.id,
    name: pokemon.name,
    notes: pokemon.notes,
    bannedAbilities: pokemon.bannedAbilities,
    formes: pokemon.formes?.map((forme) => forme.id),
  };
}

function placedPokemon(pokemon: PlacedPokemon): ClientTierPokemon {
  return { id: pokemon.id, name: pokemon.name, notes: pokemon.note };
}

export function replacePayload(
  tiers: TierDraft[],
  placed: PlacedPokemon[],
  existing: LeagueTier[] = [],
): ClientTierPayload {
  const named = existing.filter((tier) => tier.id);
  const payload: ClientTierPayload = { tiers: [], banned: [] };
  const indexToPayload = new Map<number, ClientTier>();

  tiers.forEach((draft, index) => {
    if (draft.skip || draft.banned) return;
    const match = named.find((tier) => sameName(tier.name, draft.name));
    const tier: ClientTier = {
      ...(match?.id && { id: match.id }),
      name: draft.name.trim() || `Tier ${index + 1}`,
      cost: draft.cost ?? undefined,
      pokemon: [],
    };
    payload.tiers.push(tier);
    indexToPayload.set(index, tier);
  });

  for (const pokemon of placed) {
    if (tiers[pokemon.tierIndex].banned) {
      payload.banned.push(placedPokemon(pokemon));
      continue;
    }
    indexToPayload.get(pokemon.tierIndex)?.pokemon.push(placedPokemon(pokemon));
  }
  return payload;
}

export function mergePayload(
  tiers: TierDraft[],
  placed: PlacedPokemon[],
  existing: LeagueTier[],
  existingBanned: TierPokemon[] = [],
): ClientTierPayload {
  const placedIds = new Set(placed.map((pokemon) => pokemon.id));
  const kept = (pokemon: TierPokemon) => !placedIds.has(pokemon.id);
  const payload: ClientTierPayload = {
    tiers: existing.map((tier) => ({
      ...(tier.id && { id: tier.id }),
      name: tier.name,
      cost: tier.cost,
      pokemon: tier.pokemon.filter(kept).map(existingPokemon),
    })),
    banned: existingBanned.filter(kept).map(existingPokemon),
  };

  for (const pokemon of placed) {
    const draft = tiers[pokemon.tierIndex];
    if (draft.banned) {
      payload.banned.push(placedPokemon(pokemon));
      continue;
    }
    let target = payload.tiers.find((tier) => sameName(tier.name, draft.name));
    if (!target) {
      target = { name: draft.name.trim() || 'Imported', cost: draft.cost ?? undefined, pokemon: [] };
      payload.tiers.push(target);
    }
    target.pokemon.push(placedPokemon(pokemon));
  }
  return payload;
}

export function rememberedChoices(
  preview: ImportPreview,
  resolutions: Map<string, Resolution>,
): { text: string; pokemonIds: string[] }[] {
  const choices = new Map<string, string[]>();
  for (const row of allRows(preview)) {
    if (row.entry.match.status === 'matched') continue;
    const resolution = resolutions.get(row.key);
    if (!resolution || resolution === 'skip') continue;
    choices.set(row.entry.text, resolution.map((option) => option.id));
  }
  return [...choices.entries()].map(([text, pokemonIds]) => ({ text, pokemonIds }));
}
