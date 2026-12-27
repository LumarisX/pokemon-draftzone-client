import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';

export const routes: Routes = [
  {
    path: 'users',
    loadComponent: () =>
      import('./admin-dashboard/admin-dashboard.component').then(
        (c) => c.AdminDashboardComponent,
      ),
  },
  {
    path: 'leagues',
    loadComponent: () =>
      import('./admin-leagues/admin-leagues.component').then(
        (c) => c.AdminLeaguesComponent,
      ),
  },
  {
    path: 'reports',
    loadComponent: () =>
      import('./admin-reports/admin-reports.component').then(
        (c) => c.AdminReportsComponent,
      ),
  },
  { path: 'chat-reports', redirectTo: 'reports' },
  {
    path: 'accounts',
    loadComponent: () =>
      import('./admin-accounts/admin-accounts.component').then(
        (c) => c.AdminAccountsComponent,
      ),
  },
  {
    path: 'health',
    loadComponent: () =>
      import('./telemetry/admin-health.component').then(
        (c) => c.AdminHealthComponent,
      ),
  },
  {
    path: 'usage',
    loadComponent: () =>
      import('./telemetry/admin-usage.component').then(
        (c) => c.AdminUsageComponent,
      ),
  },
  {
    path: 'settings',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () =>
      import('./admin-settings/admin-settings.component').then(
        (c) => c.AdminSettingsComponent,
      ),
  },
];
