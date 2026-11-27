import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { finalize, shareReplay, tap } from 'rxjs/operators';
import { Stat, StatScores, StatsTable, Type } from '@pdz/shared/data';
import { Pokemon } from '../utils/pokemon';
import { ApiService } from './api.service';
import { DEFAULT_RULESET } from '../rulesets';

export type PokemonSearchMoveData = {
  id?: string;
  name?: string;
  type?: string;
  category?: string;
  basePower?: number;
  accuracy?: number | boolean;
  pp?: number;
  priority?: number;
  target?: string;
};

export type PokemonFullData = {
  id: string;
  name: string;
  baseSpecies: string;
  gen: number;
  isNonstandard: string;
  types: Type[];
  abilities: string[];
  weaks: string[];
  resists: string[];
  immunities: string[];
  baseStats: StatsTable;
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
  weightkg: number;
  tier: string;
  natDexTier: string;
  doublesTier: string;
  eggGroups: string[];
  nfe: boolean;
  evolved: boolean;
  isMega: boolean;
  isPrimal: boolean;
  isGigantamax: boolean;
  prevo: string;
  evos: string[];
  requiredAbility: string;
  requiredItem: string[];
  requiredMove: string;
  coverage: string[];
  learns?: PokemonSearchMoveData[] | string[];
  num: number;
  tags: string[];
  bst: number;
  scores: StatScores;
  scoreStats?: StatsTable;
};

export type PokemonLearnsets = {
  moves: { id: string; name: string }[];
  learnsets: Record<string, number[]>;
};

type Format = string;
type Ruleset = string;

@Injectable({
  providedIn: 'root',
})
export class DataService {
  private apiService = inject(ApiService);

  cache: {
    formats?: string[];
    rulesets?: string[];
    pokemonList: { [key: string]: PokemonFullData[] };
    learnsets: { [key: string]: PokemonLearnsets };
    formes: { [key: string]: Pokemon[] };
  } = {
    pokemonList: {},
    learnsets: {},
    formes: {},
  };

  private readonly pokemonListRequests = new Map<
    string,
    Observable<PokemonFullData[]>
  >();
  private readonly learnsetRequests = new Map<
    string,
    Observable<PokemonLearnsets>
  >();

  getFormatsLegacy(): Observable<Format[]> {
    if (this.cache.formats) return of(this.cache.formats);
    return this.apiService.get<string[]>('data/formats/legacy').pipe(
      tap((formats: string[]) => {
        this.cache.formats = formats;
      }),
    );
  }

  getFormats(): Observable<
    [string, { name: string; id: string; desc?: string }[]][]
  > {
    return this.apiService.get('data/formats');
  }

  getRulesetsLegacy(): Observable<Ruleset[]> {
    if (this.cache.rulesets) return of(this.cache.rulesets);
    return this.apiService.get<string[]>('data/rulesets/legacy').pipe(
      tap((rulesets: string[]) => {
        this.cache.rulesets = rulesets;
      }),
    );
  }

  getRulesets(): Observable<
    [string, { name: string; id: string; desc?: string }[]][]
  > {
    return this.apiService.get('data/rulesets');
  }

  getRandom(
    count: number,
    ruleset: string,
    format: string,
    options: { tier?: string; banned?: string[] } = {},
  ): Observable<
    Pokemon<{
      tier: string;
      types: string[];
      baseStats: { [key in Stat]: number };
      abilities: string[];
      level: string;
    }>[]
  > {
    return this.apiService.get('data/random', {
      params: {
        count: count.toFixed(0),
        ruleset,
        format,
        ...options,
      },
    });
  }

  getPokemonList(ruleset?: string | null): Observable<PokemonFullData[]> {
    const key = ruleset || DEFAULT_RULESET;
    return this.shared(this.cache.pokemonList, this.pokemonListRequests, key, () =>
      this.apiService.get<PokemonFullData[]>('data/pokemon', {
        params: { ruleset: key, learns: 'false' },
      }),
    );
  }

  getLearnsets(ruleset?: string | null): Observable<PokemonLearnsets> {
    const key = ruleset || DEFAULT_RULESET;
    return this.shared(this.cache.learnsets, this.learnsetRequests, key, () =>
      this.apiService.get<PokemonLearnsets>('data/learnsets', {
        params: { ruleset: key },
      }),
    );
  }

  private shared<T>(
    cache: Record<string, T>,
    requests: Map<string, Observable<T>>,
    key: string,
    fetch: () => Observable<T>,
  ): Observable<T> {
    const cached = cache[key];
    if (cached) return of(cached);
    const pending = requests.get(key);
    if (pending) return pending;
    const request = fetch().pipe(
      tap((value) => {
        cache[key] = value;
      }),
      finalize(() => requests.delete(key)),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
    requests.set(key, request);
    return request;
  }

  getPokemonMoves(
    rulesetId: string,
    pokemonId: string,
  ): Observable<PokemonSearchMoveData[]> {
    return this.apiService.get<PokemonSearchMoveData[]>(
      `data/pokemon/${pokemonId}/learnset`,
      { params: { ruleset: rulesetId } },
    );
  }

  getFormes(ruleset: string, id: string): Observable<Pokemon[]> {
    if (this.cache.formes[id]) return of(this.cache.formes[id]);
    return this.apiService
      .get<Pokemon[]>(`data/pokemon/${id}/formes`, { params: { ruleset } })
      .pipe(
        tap((list: Pokemon[]) => {
          this.cache.formes[id] = list;
        }),
      );
  }
}
