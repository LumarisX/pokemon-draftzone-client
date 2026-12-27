import { inject, Injectable } from '@angular/core';
import { ApiService } from '@pdz/core/services/api.service';
import { Observable, tap } from 'rxjs';
import {
  QuickDraftPokemon,
  QuickDraftRoom,
  QuickDraftSettings,
  QuickDraftSetup,
} from './quick-draft.model';
import { quickDraftStorage } from './quick-draft.storage';

const ROOT = 'quick-draft';

type JoinedRoom = { token: string; room: QuickDraftRoom };

@Injectable({ providedIn: 'root' })
export class QuickDraftService {
  private readonly api = inject(ApiService);

  setup(ruleset: string, format: string): Observable<QuickDraftSetup> {
    return this.api.get(`${ROOT}/setup`, { params: { ruleset, format } });
  }

  drawOptions(
    { ruleset, format, megas }: QuickDraftSettings,
    tier: string,
    team: readonly QuickDraftPokemon[],
    seen: readonly string[],
  ): Observable<QuickDraftPokemon[]> {
    return this.api.post(`${ROOT}/options`, {
      ruleset,
      format,
      megas,
      tier,
      team: team.map(({ id }) => id),
      seen,
    });
  }

  createRoom(
    name: string,
    settings: QuickDraftSettings,
  ): Observable<JoinedRoom> {
    return this.api
      .post<JoinedRoom>(`${ROOT}/rooms`, { name, settings })
      .pipe(tap((joined) => this.keepSeat(name, joined)));
  }

  joinRoom(code: string, name: string): Observable<JoinedRoom> {
    return this.api
      .post<JoinedRoom>(`${this.room(code)}/players`, { name })
      .pipe(tap((joined) => this.keepSeat(name, joined)));
  }

  getRoom(code: string, version: number): Observable<QuickDraftRoom> {
    return this.api.get(this.room(code), {
      params: { version },
      additionalHeaders: this.headers(code),
      errorHandlingOptions: { suppressStatuses: [404] },
    });
  }

  updateSettings(
    code: string,
    settings: QuickDraftSettings,
  ): Observable<QuickDraftRoom> {
    return this.api.put(`${this.room(code)}/settings`, settings, {
      additionalHeaders: this.headers(code),
    });
  }

  start(code: string): Observable<QuickDraftRoom> {
    return this.act(code, 'start');
  }

  reset(code: string): Observable<QuickDraftRoom> {
    return this.act(code, 'reset');
  }

  pick(
    code: string,
    pick: number,
    pokemonId: string,
  ): Observable<QuickDraftRoom> {
    return this.act(code, 'picks', { pick, pokemonId });
  }

  reroll(code: string, pick: number): Observable<QuickDraftRoom> {
    return this.act(code, 'rerolls', { pick });
  }

  removePlayer(code: string, playerId: string): Observable<void> {
    return this.api.delete(`${this.room(code)}/players/${playerId}`, {
      additionalHeaders: this.headers(code),
    });
  }

  eventsPath(code: string): string {
    return `${this.room(code)}/events`;
  }

  private act(
    code: string,
    action: string,
    body: object = {},
  ): Observable<QuickDraftRoom> {
    return this.api.post(`${this.room(code)}/${action}`, body, {
      additionalHeaders: this.headers(code),
    });
  }

  private keepSeat(name: string, { token, room }: JoinedRoom): void {
    quickDraftStorage.saveToken(room.code, token);
    quickDraftStorage.saveName(name);
  }

  private room(code: string): string {
    return `${ROOT}/rooms/${encodeURIComponent(code)}`;
  }

  private headers(code: string): { [key: string]: string } {
    const token = quickDraftStorage.token(code);
    return token ? { 'x-quick-draft-token': token } : {};
  }
}
