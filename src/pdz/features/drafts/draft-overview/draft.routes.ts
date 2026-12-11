import { Routes } from '@angular/router';
import { AuthGuard } from '@auth0/auth0-angular';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { DraftFormEditComponent } from './draft-form/draft-form-edit/draft-form-edit.component';
import { DraftFormNewComponent } from './draft-form/draft-form-new/draft-form-new.component';
import { DraftStatsComponent } from './draft-stats/draft-stats.component';

export const externalRoutes: Routes = [
  {
    path: '',
    redirectTo: `/${LEAGUE_ZONE_PATH}`,
    pathMatch: 'full',
  },
  {
    path: 'new',
    component: DraftFormNewComponent,
    canActivate: [AuthGuard],
  },
  {
    path: 'edit',
    component: DraftFormEditComponent,
    canActivate: [AuthGuard],
  },
  {
    path: 'archives/:teamId/stats',
    component: DraftStatsComponent,
    canActivate: [AuthGuard],
  },
  {
    path: ':teamId/matchup/:matchupId',
    loadChildren: () =>
      import('../matchup-overview/matchup.routes').then((m) => m.routes),
  },
  {
    path: ':teamId/stats',
    redirectTo: ':teamId',
  },
  {
    path: ':teamId',
    loadChildren: () =>
      import('../opponent-overview/opponent.routes').then((m) => m.routes),
  },
];
