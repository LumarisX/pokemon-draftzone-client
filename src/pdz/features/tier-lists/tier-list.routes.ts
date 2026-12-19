import { Routes } from '@angular/router';
import { AuthGuard } from '@auth0/auth0-angular';
import { signedInOr } from '@pdz/core/guards/signed-in-or/signed-in-or.guard';
import { unsavedChangesGuard } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { FIND_PATH, TIER_LIST_PATH } from '@pdz/core/route-paths';
import { TierListBrowseComponent } from './tier-list-browse/tier-list-browse.component';
import { TierListCompareComponent } from './tier-list-compare/tier-list-compare.component';
import { TierListCreateComponent } from './tier-list-create/tier-list-create.component';
import { TierListHistoryComponent } from './tier-list-history/tier-list-history.component';
import { TierListImportComponent } from './tier-list-import/tier-list-import.component';
import { TierListsHomeComponent } from './tier-lists-home/tier-lists-home.component';
import { TierListShellComponent } from './tier-list-shell.component';
import { TierListFormComponent } from './tier-list/tier-list-form/tier-list-form.component';
import { TierListComponent } from './tier-list/tier-list.component';

export const routes: Routes = [
  {
    path: '',
    component: TierListsHomeComponent,
    pathMatch: 'full',
    canActivate: [signedInOr(['/', TIER_LIST_PATH, FIND_PATH])],
  },
  {
    path: FIND_PATH,
    component: TierListBrowseComponent,
  },
  {
    path: 'new',
    component: TierListCreateComponent,
    canActivate: [AuthGuard],
  },
  {
    path: 'import',
    component: TierListImportComponent,
    canActivate: [AuthGuard],
  },
  {
    path: '',
    component: TierListShellComponent,
    children: [
      {
        path: ':tierListSlug',
        component: TierListComponent,
      },
      {
        path: ':tierListSlug/edit',
        component: TierListFormComponent,
        canActivate: [AuthGuard],
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: ':tierListSlug/import',
        component: TierListImportComponent,
        canActivate: [AuthGuard],
      },
      {
        path: ':tierListSlug/history',
        component: TierListHistoryComponent,
      },
      {
        path: ':tierListSlug/compare',
        component: TierListCompareComponent,
      },
    ],
  },
];
