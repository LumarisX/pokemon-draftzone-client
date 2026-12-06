import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@pdz/core/services/auth0.service';
import { map, take } from 'rxjs';

export function signedInOr(fallback: string[]): CanActivateFn {
  return () => {
    const router = inject(Router);
    return inject(AuthService).isAuthenticated$.pipe(
      take(1),
      map((signedIn) => signedIn || router.createUrlTree(fallback)),
    );
  };
}
