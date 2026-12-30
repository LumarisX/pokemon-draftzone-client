import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { DataService, PokemonFullData } from './data.service';

describe('DataService.getFormes', () => {
  it('keeps each ruleset\'s formes apart', () => {
    const get = jest.fn((_path: string, { params }) =>
      of([{ id: params.ruleset, name: params.ruleset }]),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: { get } }],
    });
    const service = TestBed.inject(DataService);
    const ids: string[] = [];

    for (const ruleset of ['Gen9 NatDex', 'Paldea Dex', 'Gen9 NatDex'])
      service.getFormes(ruleset, 'tauros').subscribe(([forme]) => ids.push(forme.id));

    expect(ids).toEqual(['Gen9 NatDex', 'Paldea Dex', 'Gen9 NatDex']);
    expect(get).toHaveBeenCalledTimes(2);
  });
});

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
