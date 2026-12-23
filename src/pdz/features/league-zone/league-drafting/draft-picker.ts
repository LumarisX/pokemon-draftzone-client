import { InjectionToken, Signal } from '@angular/core';
import { League } from '@pdz/features/league-zone/league.interface';

export type DraftChoice = {
  id: string;
  name: string;
  addons?: string[];
  tier: string;
  cost?: number;
  types?: League.LeaguePokemon['types'];
};

export type QueueOption = {
  slot: number;
  round: number;
  picksAway: number | null;
  optional: boolean;
  choices: League.LeaguePokemon[];
};

export type DraftPickMode = 'draft' | 'queue' | null;

export interface DraftPicker {
  readonly pickMode: Signal<DraftPickMode>;
  readonly queueOptions: Signal<QueueOption[]>;
  readonly pointsLeft: Signal<number | null>;
  readonly budgetEnforced: Signal<boolean>;
  readonly takenIds: Signal<ReadonlySet<string>>;
  readonly isSubmitting: Signal<boolean>;
  draft(choice: DraftChoice): void;
  queue(choice: DraftChoice, slot: number): void;
  unqueue(pokemonId: string, slot: number): void;
}

export const DRAFT_PICKER = new InjectionToken<DraftPicker>('DRAFT_PICKER');
