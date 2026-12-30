import {
  HttpClient,
  HttpErrorResponse,
  HttpInterceptorFn,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@auth0/auth0-angular';
import { TimeoutError } from '@auth0/auth0-spa-js';
import { defer, switchMap, throwError } from 'rxjs';
import { ErrorService } from '@pdz/layout/error/error.service';
import { ApiError } from '@pdz/core/services/api-error';
import { ApiService } from '@pdz/core/services/api.service';
import { AuthRecoveryService } from '@pdz/core/services/auth-recovery.service';
import {
  authRecoveryInterceptor,
  BUSY_RETRIES,
} from './auth-recovery.interceptor';

describe('authRecoveryInterceptor', () => {
  let token: jest.Mock;
  let http: HttpClient;
  let server: HttpTestingController;
  let recordError: jest.Mock;

  beforeEach(() => {
    token = jest.fn(async () => 'token');
    recordError = jest.fn();
    const tokenInterceptor: HttpInterceptorFn = (req, next) =>
      defer(() => token()).pipe(switchMap(() => next(req)));

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authRecoveryInterceptor, tokenInterceptor]),
        ),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: {} },
        { provide: ErrorService, useValue: { recordError } },
      ],
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('waits again when another request is still refreshing the sign-in, then sends once', async () => {
    token
      .mockRejectedValueOnce(new TimeoutError())
      .mockRejectedValueOnce(new TimeoutError());
    const next = jest.fn();
    http.post('/room', {}).subscribe(next);
    await settle();

    server.expectOne('/room').flush({ ok: true });
    expect(next).toHaveBeenCalledWith({ ok: true });
    expect(token).toHaveBeenCalledTimes(3);
  });

  it('gives up as a failed request that pages already know how to show', async () => {
    token.mockRejectedValue(new TimeoutError());
    const error = jest.fn();
    TestBed.inject(ApiService).get('room').subscribe({ error });
    await settle();

    expect(token).toHaveBeenCalledTimes(BUSY_RETRIES + 1);
    expect(error.mock.calls[0][0]).toBeInstanceOf(ApiError);
    expect(error.mock.calls[0][0].status).toBe(0);
    expect(recordError).toHaveBeenCalledTimes(1);
  });

  it('never repeats a request the server refused', async () => {
    const error = jest.fn();
    http.post('/room', {}).subscribe({ error });
    await settle();

    server
      .expectOne('/room')
      .flush('timeout', { status: 500, statusText: 'Server Error' });
    await settle();

    server.expectNone('/room');
    expect(error.mock.calls[0][0]).toBeInstanceOf(HttpErrorResponse);
    expect(error.mock.calls[0][0].status).toBe(500);
    expect(token).toHaveBeenCalledTimes(1);
  });

  it('starts a new sign-in when the token is dead', async () => {
    const recover = jest
      .spyOn(TestBed.inject(AuthRecoveryService), 'recover')
      .mockReturnValue(true);
    token.mockImplementation(() =>
      throwError(() => ({ error: 'invalid_grant' })),
    );
    const complete = jest.fn();
    http.get('/room').subscribe({ complete });
    await settle();

    expect(recover).toHaveBeenCalledTimes(1);
    expect(token).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalled();
  });
});
