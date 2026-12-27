import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ErrorService } from '@pdz/layout/error/error.service';
import { ApiService } from './api.service';

describe('ApiService requests in flight', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ErrorService, useValue: { recordError: jest.fn() } },
      ],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  const requests = () => http.match((request) => request.url.endsWith('/room'));

  it('shares one request between identical gets', () => {
    api.get('room').subscribe();
    api.get('room').subscribe();
    expect(requests()).toHaveLength(1);
  });

  it('never shares a request between different headers', () => {
    api.get('room').subscribe();
    api.get('room', { additionalHeaders: { 'x-seat': 'a' } }).subscribe();
    expect(requests()).toHaveLength(2);
  });
});
