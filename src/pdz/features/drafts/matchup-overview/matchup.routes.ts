import { Routes } from '@angular/router';
import { AuthGuard } from '@auth0/auth0-angular';
import { unsavedChangesGuard } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { MatchupOverviewComponent } from './matchup-overview.component';
import { DRAFT_MATCHUP_PAGE } from './matchup-page.config';

export const routes: Routes = [
  {
    path: '',
    canActivate: [AuthGuard],
    component: MatchupOverviewComponent,
    data: { matchup: DRAFT_MATCHUP_PAGE },
  },
  {
    path: 'teambuilder',
    canActivate: [AuthGuard],
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () =>
      import('@pdz/features/teambuilder/ui/teambuilder.component').then(
        (m) => m.TeambuilderComponent,
      ),
    data: { matchup: DRAFT_MATCHUP_PAGE },
  },
];
