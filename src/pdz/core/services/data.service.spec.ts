import { TestBed } from '@angular/core/testing';
import { Subject, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { DataService, PokemonFullData } from './data.service';

describe('DataService.getPokemonList', () => {
  let get: jest.Mock;
  let service: DataService;

  beforeEach(() => {
    get = jest.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: { get } }],
    });
    service = TestBed.inject(DataService);
  });

  it('shares one request between callers that ask before it returns', () => {
    const response = new Subject<PokemonFullData[]>();
    get.mockReturnValue(response);
    const received: PokemonFullData[][] = [];

    for (let i = 0; i < 5; i++)
      service.getPokemonList('Gen9 NatDex').subscribe((list) => received.push(list));
    response.next([{ id: 'pikachu' } as PokemonFullData]);
    response.complete();

    expect(get).toHaveBeenCalledTimes(1);
    expect(received).toHaveLength(5);
  });

  it('serves later calls from the cache', () => {
    const response = new Subject<PokemonFullData[]>();
    get.mockReturnValue(response);
    service.getPokemonList('Gen9 NatDex').subscribe();
    response.next([]);
    response.complete();

    service.getPokemonList('Gen9 NatDex').subscribe();

    expect(get).toHaveBeenCalledTimes(1);
  });

  it('asks again after a failed request', () => {
    get.mockReturnValueOnce(throwError(() => new Error('down')));
    service.getPokemonList('Gen9 NatDex').subscribe({ error: () => undefined });
    const response = new Subject<PokemonFullData[]>();
    get.mockReturnValueOnce(response);

    service.getPokemonList('Gen9 NatDex').subscribe();

    expect(get).toHaveBeenCalledTimes(2);
  });

  it('asks for the list without learnsets and fetches them separately', () => {
    get.mockImplementation(() => new Subject());
    service.getPokemonList('Gen9 NatDex').subscribe();
    service.getLearnsets('Gen9 NatDex').subscribe();
    service.getLearnsets('Gen9 NatDex').subscribe();

    expect(get.mock.calls).toEqual([
      ['data/pokemon', { params: { ruleset: 'Gen9 NatDex', learns: 'false' } }],
      ['data/learnsets', { params: { ruleset: 'Gen9 NatDex' } }],
    ]);
  });

  it('keeps rulesets apart', () => {
    get.mockImplementation(() => new Subject());
    service.getPokemonList('Gen9 NatDex').subscribe();
    service.getPokemonList('Paldea Dex').subscribe();

    expect(get).toHaveBeenCalledTimes(2);
  });
});
