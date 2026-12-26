import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { AuthGuard } from '@auth0/auth0-angular';
import {
  ABOUT_PATH,
  ADMIN_PATH,
  AI_POLICY_PATH,
  DASHBOARD_PATH,
  DEBUG_PATH,
  DELETION_PATH,
  DISCORD_CALLBACK_PATH,
  DRAFT_OVERVIEW_PATH,
  EXTERNAL_LINK_PATH,
  EXTERNAL_TOURNAMENTS_PATH,
  FIND_PATH,
  HOME_PATH,
  LEAGUE_ADS_PATH,
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  PRIVACY_PATH,
  PROFILE_PATH,
  SETTINGS_PATH,
  SHARED_MATCHUP_PATH,
  STATISTICS_PATH,
  SUPPORT_PATH,
  TERMS_PATH,
  TIER_LIST_PATH,
  TOOLS_PATH,
} from '@pdz/core/route-paths';
import { deletionGuard } from '@pdz/core/guards/deletion/deletion.guard';
import { adminGuard } from '@pdz/core/guards/admin/admin.guard';
import { unsavedChangesGuard } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { SHARED_MATCHUP_PAGE } from '@pdz/features/drafts/matchup-overview/matchup-page.config';
import { LegacyHomepageComponent } from '@pdz/features/pages/legacy-homepage/legacy-homepage.component';
import { NotFoundComponent } from '@pdz/features/pages/not-found/not-found.component';
import { externalLinkBypassGuard } from './features/pages/external-link/external-link.guard';

export const routes: Routes = [
  {
    path: DEBUG_PATH,
    loadChildren: () =>
      import('@pdz/core/debug/debug.routes').then((m) => m.routes),
  },
  {
    path: EXTERNAL_LINK_PATH,
    loadComponent: () =>
      import('@pdz/features/pages/external-link/external-link.component').then(
        (c) => c.ExternalLinkComponent,
      ),
    canActivate: [externalLinkBypassGuard],
  },
  {
    path: '',
    canActivateChild: [deletionGuard],
    children: [
      { path: '', component: LegacyHomepageComponent },
      {
        path: HOME_PATH,
        loadComponent: () =>
          import('@pdz/features/pages/home/home.component').then(
            (c) => c.HomeComponent,
          ),
      },
      {
        path: DRAFT_OVERVIEW_PATH,
        children: [
          { path: '', pathMatch: 'full', redirectTo: `/${LEAGUE_ZONE_PATH}` },
          {
            path: '**',
            redirectTo: ({ url, queryParams, fragment }) =>
              inject(Router).createUrlTree(
                [
                  '/',
                  DASHBOARD_PATH,
                  EXTERNAL_TOURNAMENTS_PATH,
                  ...url.map((segment) => segment.path),
                ],
                { queryParams, fragment: fragment ?? undefined },
              ),
          },
        ],
      },
      {
        path: DASHBOARD_PATH,
        loadChildren: () =>
          import('@pdz/features/leagues-home/leagues-home.routes').then(
            (m) => m.dashboardRoutes,
          ),
      },
      {
        path: PROFILE_PATH,
        canActivate: [AuthGuard],
        loadComponent: () =>
          import('@pdz/features/profile/profile.component').then(
            (c) => c.ProfileComponent,
          ),
      },
      {
        path: `${PROFILE_PATH}/:profileId`,
        loadComponent: () =>
          import('@pdz/features/profile/public-profile/public-profile.component').then(
            (c) => c.PublicProfileComponent,
          ),
      },
      {
        path: SETTINGS_PATH,
        canActivate: [AuthGuard],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('@pdz/features/account/settings/account-settings.component').then(
            (c) => c.AccountSettingsComponent,
          ),
      },
      {
        path: `${SETTINGS_PATH}/${DISCORD_CALLBACK_PATH}`,
        canActivate: [AuthGuard],
        loadComponent: () =>
          import('@pdz/features/account/discord-callback/discord-callback.component').then(
            (c) => c.DiscordCallbackComponent,
          ),
      },
      {
        path: `${SETTINGS_PATH}/${DELETION_PATH}`,
        canActivate: [AuthGuard],
        loadComponent: () =>
          import('@pdz/features/account/deletion/account-deletion.component').then(
            (c) => c.AccountDeletionComponent,
          ),
      },
      {
        path: PLANNER_PATH,
        loadChildren: () =>
          import('@pdz/features/planner/planner.routes').then((m) => m.routes),
      },
      {
        path: LEAGUE_ZONE_PATH,
        loadChildren: () =>
          import('@pdz/features/league-zone/league-zone.routes').then(
            (m) => m.routes,
          ),
      },
      {
        path: TOOLS_PATH,
        loadChildren: () =>
          import('@pdz/features/tools/tools.routes').then((m) => m.routes),
      },
      {
        path: STATISTICS_PATH,
        loadChildren: () =>
          import('@pdz/features/statistics/statistics.routes').then(
            (m) => m.routes,
          ),
      },
      {
        path: TIER_LIST_PATH,
        loadChildren: () =>
          import('@pdz/features/tier-lists/tier-list.routes').then(
            (m) => m.routes,
          ),
      },
      {
        path: `${SHARED_MATCHUP_PATH}/:id`,
        loadComponent: () =>
          import(
            '@pdz/features/drafts/matchup-overview/matchup-overview.component'
          ).then((c) => c.MatchupOverviewComponent),
        data: { matchup: SHARED_MATCHUP_PAGE },
      },
      {
        path: LEAGUE_ADS_PATH,
        children: [{ path: '**', redirectTo: `/${LEAGUE_ZONE_PATH}/${FIND_PATH}` }],
      },
      {
        path: ADMIN_PATH,
        canActivate: [adminGuard],
        loadChildren: () =>
          import('@pdz/features/admin/admin.routes').then((m) => m.routes),
      },
      {
        path: SUPPORT_PATH,
        loadComponent: () =>
          import('@pdz/features/pages/support/support.component').then(
            (c) => c.SupportComponent,
          ),
      },
      { path: 'supporters', redirectTo: `/${SUPPORT_PATH}` },
      { path: 'donate', redirectTo: `/${SUPPORT_PATH}` },
      {
        path: ABOUT_PATH,
        loadComponent: () =>
          import('@pdz/features/pages/about/about.component').then(
            (c) => c.AboutComponent,
          ),
      },
      {
        path: PRIVACY_PATH,
        data: { document: 'privacy' },
        loadComponent: () =>
          import('@pdz/features/pages/legal/legal-page.component').then(
            (c) => c.LegalPageComponent,
          ),
      },
      {
        path: AI_POLICY_PATH,
        data: { document: 'ai' },
        loadComponent: () =>
          import('@pdz/features/pages/legal/legal-page.component').then(
            (c) => c.LegalPageComponent,
          ),
      },
      {
        path: TERMS_PATH,
        data: { document: 'terms' },
        loadComponent: () =>
          import('@pdz/features/pages/legal/legal-page.component').then(
            (c) => c.LegalPageComponent,
          ),
      },
    ],
  },
  { path: '**', component: NotFoundComponent },
];
