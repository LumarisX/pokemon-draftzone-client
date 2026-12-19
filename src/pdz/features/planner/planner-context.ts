import { BehaviorSubject } from 'rxjs';
import { DraftPokemon } from '@pdz/features/drafts/draft.model';
import { StatScores } from '@pdz/shared/data';

export type PlannerTier = {
  tier: string;
  cost: number | null;
  rank: number;
  scores?: StatScores;
  bannedAbilities?: string[];
};

export type PlannerOwner = { teamName: string; teamLogo?: string };

export type PlannerTierRequirement = { tierName: string; required: number };

export type PlannerPokemon = { id: string; name: string };

export type PlannerContext = {
  storageKey: string;
  name: string;
  teamName: string | null;
  format: string;
  ruleset: string;
  min: number;
  max: number;
  totalPoints: number;
  tiers: ReadonlyMap<string, PlannerTier>;
  owners: ReadonlyMap<string, PlannerOwner>;
  options$: BehaviorSubject<DraftPokemon[]>;
  roster: PlannerPokemon[];
  tierRequirements: PlannerTierRequirement[];
  tournament: PlannerTournament;
  tierListLink: string[];
};

export type PlannerTournament = { league: string; tournament: string };

export type PlannerSlot = { id?: string; tier: string; locked: boolean };

export function reservedTiers(
  slots: readonly PlannerSlot[],
  requirements: readonly PlannerTierRequirement[],
  min: number,
): (string | null)[] {
  const reserved: (string | null)[] = slots.map(() => null);
  if (!requirements.length) return reserved;

  const counts = new Map<string, number>();
  for (const slot of slots)
    if (slot.id) counts.set(slot.tier, (counts.get(slot.tier) ?? 0) + 1);
  const needed = requirements.flatMap((requirement) =>
    Array<string>(
      Math.max(0, requirement.required - (counts.get(requirement.tierName) ?? 0)),
    ).fill(requirement.tierName),
  );
  if (!needed.length) return reserved;

  const open = slots
    .map((slot, index) => (!slot.id && !slot.locked ? index : -1))
    .filter((index) => index >= 0);
  const picks = [
    ...open.filter((index) => index < min).reverse(),
    ...open.filter((index) => index >= min),
  ]
    .slice(0, needed.length)
    .sort((a, b) => a - b);
  picks.forEach((index, position) => (reserved[index] = needed[position]));
  return reserved;
}

export function rosterChanges(
  team: PlannerPokemon[],
  roster: PlannerPokemon[],
): { added: PlannerPokemon[]; dropped: PlannerPokemon[] } {
  const teamIds = new Set(team.map((pokemon) => pokemon.id));
  const rosterIds = new Set(roster.map((pokemon) => pokemon.id));
  return {
    added: team.filter((pokemon) => !rosterIds.has(pokemon.id)),
    dropped: roster.filter((pokemon) => !teamIds.has(pokemon.id)),
  };
}
