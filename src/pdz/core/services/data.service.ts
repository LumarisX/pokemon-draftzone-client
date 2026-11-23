import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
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
    formes: { [key: string]: Pokemon[] };
  } = {
    pokemonList: {},
    formes: {},
  };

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

  getPokemonList(ruleset?: string | null) {
    if (!ruleset) ruleset = DEFAULT_RULESET;
    if (this.cache.pokemonList[ruleset])
      return of(this.cache.pokemonList[ruleset]);
    return this.apiService
      .get<PokemonFullData[]>('data/pokemon', { params: { ruleset: ruleset } })
      .pipe(
        tap((list) => {
          this.cache.pokemonList[ruleset] = list;
        }),
      );
  }

  advancesearch(query: string[], ruleset?: string, format?: string) {
    let encodedQuery = encodeURIComponent(query.join(''));
    let params: { [key: string]: string } = { query: encodedQuery };
    if (ruleset) params['ruleset'] = ruleset;
    return this.apiService.get<PokemonFullData[]>('data/advancesearch', {
      params,
    });
  }

  pokemonSearch(
    query: string | string[] | Record<string, unknown>,
    ruleset?: string,
    format?: string,
  ) {
    const queryText =
      typeof query === 'string' || Array.isArray(query) ? query : undefined;
    const joinedQueryText = Array.isArray(queryText)
      ? queryText.join('')
      : queryText;

    let parsedQuery: unknown = query;
    if (joinedQueryText !== undefined) {
      parsedQuery = joinedQueryText;
      try {
        parsedQuery = JSON.parse(joinedQueryText);
      } catch {
        parsedQuery = joinedQueryText;
      }
    }

    return this.apiService.post<{
      results: PokemonFullData[];
      total: number;
      limit: number;
      offset: number;
    }>('data/pokemonsearch', {
      ruleset,
      query: parsedQuery,
    });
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
