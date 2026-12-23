import { Injectable, signal } from '@angular/core';
import { samplePool } from './lab-fixtures';
import { SharedKey, SharedPool, sharedFrom } from './pool-rules';

export type ApprovedBy = 'organizers' | 'coaches';

export type LabExtras = {
  autoRounds: boolean;
  earlyRounds: boolean;
  opponentApproves: boolean;
  requireReplays: boolean;
  teamTrades: boolean;
  freeAgents: boolean;
  tradesBy: ApprovedBy;
  resultsChannelId: string;
  tradesChannelId: string;
  roundsChannelId: string;
  poolChannels: boolean;
  autoStart: boolean;
  shared: SharedPool;
  overrides: Record<string, readonly SharedKey[]>;
};

export const DEFAULT_EXTRAS: LabExtras = {
  autoRounds: true,
  earlyRounds: false,
  opponentApproves: false,
  requireReplays: false,
  teamTrades: true,
  freeAgents: true,
  tradesBy: 'organizers',
  resultsChannelId: '',
  tradesChannelId: '',
  roundsChannelId: '',
  poolChannels: false,
  autoStart: false,
  shared: sharedFrom(samplePool('', '')),
  overrides: {},
};

export const EXTRA_CHANNELS = [
  'resultsChannelId',
  'tradesChannelId',
  'roundsChannelId',
] as const satisfies readonly (keyof LabExtras)[];

export type ExtraChannel = (typeof EXTRA_CHANNELS)[number];

export const EXTRA_SEASON_KEYS = [
  'autoRounds',
  'earlyRounds',
  'opponentApproves',
  'requireReplays',
  'teamTrades',
  'freeAgents',
  'tradesBy',
] as const satisfies readonly (keyof LabExtras)[];

@Injectable()
export class LabExtrasStore {
  private readonly state = signal<LabExtras>(DEFAULT_EXTRAS);
  readonly value = this.state.asReadonly();

  set<K extends keyof LabExtras>(key: K, value: LabExtras[K]): void {
    this.state.update((extras) => ({ ...extras, [key]: value }));
  }

  restore(value: LabExtras): void {
    this.state.set(value);
  }
}
