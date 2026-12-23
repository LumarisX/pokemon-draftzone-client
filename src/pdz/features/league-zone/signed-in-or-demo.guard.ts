import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { AuthGuard } from '@auth0/auth0-angular';
import { isDemoLeague } from '@pdz/core/demo/demo-league';

export const signedInOrDemo: CanActivateFn = (route, state) =>
  route.pathFromRoot.some((part) =>
    isDemoLeague(part.paramMap.get('leagueSlug')),
  ) || inject(AuthGuard).canActivate(route, state);
