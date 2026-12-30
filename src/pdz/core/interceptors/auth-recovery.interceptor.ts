import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, EMPTY, of, retry, throwError } from 'rxjs';
import {
  AuthRecoveryService,
  isSignInBusy,
} from '@pdz/core/services/auth-recovery.service';

export const BUSY_RETRIES = 3;

export const authRecoveryInterceptor: HttpInterceptorFn = (req, next) => {
  const recovery = inject(AuthRecoveryService);

  return next(req).pipe(
    retry({
      count: BUSY_RETRIES,
      delay: (error) =>
        isSignInBusy(error) ? of(true) : throwError(() => error),
    }),
    catchError((error) => {
      if (isSignInBusy(error))
        return throwError(
          () =>
            new HttpErrorResponse({
              error,
              status: 0,
              statusText: 'Sign-in timed out',
              url: req.url,
            }),
        );
      if (!recovery.isDeadTokenError(error)) return throwError(() => error);
      if (!recovery.recover()) return throwError(() => error);
      return EMPTY;
    }),
  );
};
