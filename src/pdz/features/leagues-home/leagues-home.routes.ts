import { Routes } from '@angular/router';
import {
  EXTERNAL_TOURNAMENTS_PATH,
  LEAGUE_ZONE_PATH,
} from '@pdz/core/route-paths';
import {
  DRAFT_AREA,
  EXTERNAL_DRAFTS_AREA,
} from '@pdz/features/drafts/draft-area';

export const dashboardRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: `/${LEAGUE_ZONE_PATH}`,
  },
  {
    path: EXTERNAL_TOURNAMENTS_PATH,
    providers: [{ provide: DRAFT_AREA, useValue: EXTERNAL_DRAFTS_AREA }],
    loadChildren: () =>
      import('@pdz/features/drafts/draft-overview/draft.routes').then(
        (m) => m.externalRoutes,
      ),
  },
];
