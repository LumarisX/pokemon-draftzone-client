import { Routes } from '@angular/router';
import { AuthGuard } from '@auth0/auth0-angular';
import {
  FIND_PATH,
  LEAGUE_HALL_OF_FAME_PATH,
  LEAGUE_ORGANIZERS_PATH,
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
  ORGANIZER_INVITE_PATH,
  PLANNER_PATH,
  POWER_RANKINGS_PATH,
  STANDINGS_PATH,
  STANDINGS_POKEMON_PATH,
  TOURNAMENT_ACCESS_PATH,
  TOURNAMENT_LOG_PATH,
} from '@pdz/core/route-paths';
import { LeaguesHomeComponent } from '@pdz/features/leagues-home/leagues-home.component';
import { HallOfFameComponent } from './hall-of-fame/hall-of-fame.component';
import { MatchupOverviewComponent } from '../drafts/matchup-overview/matchup-overview.component';
import { LEAGUE_MATCHUP_PAGE } from '../drafts/matchup-overview/matchup-page.config';
import { LeagueDirectoryComponent } from './league-directory/league-directory.component';
import { signedInOr } from '@pdz/core/guards/signed-in-or/signed-in-or.guard';
import { TierListFormComponent } from '../tier-lists/tier-list/tier-list-form/tier-list-form.component';
import { unsavedChangesGuard } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { TierListComponent } from '../tier-lists/tier-list/tier-list.component';
import { TierListCompareComponent } from '../tier-lists/tier-list-compare/tier-list-compare.component';
import { TierListHistoryComponent } from '../tier-lists/tier-list-history/tier-list-history.component';
import { TierListImportComponent } from '../tier-lists/tier-list-import/tier-list-import.component';
import { plannerSyncResolver } from '../planner/planner-sync.service';
import { TournamentLogComponent } from './tournament-log/tournament-log.component';
import { PoolDashboardComponent } from './pools/pool-dashboard/pool-dashboard.component';
import { PowerRankingsComponent } from './power-rankings/power-rankings.component';
import { SharedBallotComponent } from './power-rankings/shared-ballot/shared-ballot.component';
import { SchedulePageComponent } from './schedule/schedule-page.component';
import { LeagueDraftComponent } from './league-drafting/league-drafting.component';
import { LeagueCreateComponent } from './league-create/league-create.component';
import { LeagueEditComponent } from './league-edit/league-edit.component';
import { LeagueLandingComponent } from './league-landing/league-landing.component';
import { LeagueMatchupComponent } from './league-matchup/league-matchup.component';
import { LeagueOrganizersComponent } from './league-organizers/league-organizers.component';
import { leagueRoleGuard } from './league-role.guard';
import { signedInOrDemo } from './signed-in-or-demo.guard';
import { LeagueRulesOverviewComponent } from './league-rules-overview/league-rules-overview.component';
import { LeagueSignUpComponent } from './league-sign-up/league-sign-up.component';
import { LeagueStandingsComponent } from './league-standings/league-standings.component';
import { LeagueTeamComponent } from './league-team/league-team.component';
import { LeagueTeamsComponent } from './league-teams/league-teams.component';
import { LeagueTradesComponent } from './league-trades/league-trades.component';
import { OrganizerInviteComponent } from './organizer-invite/organizer-invite.component';
import { TournamentAccessComponent } from './tournaments/tournament-access/tournament-access.component';
import { TournamentCreateComponent } from './tournament-create/tournament-create.component';
import { tournamentDraftRedirect } from './tournaments/tournament-draft/tournament-draft.guard';
import { TournamentPoolsComponent } from './tournaments/tournament-pools/tournament-pools.component';
import { TournamentLandingComponent } from './tournaments/tournament-landing/tournament-landing.component';
import { TournamentLayoutComponent } from './tournaments/tournament-layout/tournament-layout.component';

export const routes: Routes = [
  {
    path: '',
    component: LeaguesHomeComponent,
    canActivate: [signedInOr(['/', LEAGUE_ZONE_PATH, FIND_PATH])],
  },
  {
    path: FIND_PATH,
    component: LeagueDirectoryComponent,
  },
  {
    path: 'new',
    component: LeagueCreateComponent,
    canActivate: [AuthGuard],
  },
  {
    path: `:leagueSlug`,
    component: LeagueLandingComponent,
  },
  {
    path: `:leagueSlug/${LEAGUE_HALL_OF_FAME_PATH}`,
    component: HallOfFameComponent,
  },
  {
    path: ':leagueSlug/edit',
    component: LeagueEditComponent,
    canActivate: [signedInOrDemo],
  },
  {
    path: `:leagueSlug/${LEAGUE_ORGANIZERS_PATH}`,
    component: LeagueOrganizersComponent,
    canActivate: [signedInOrDemo],
  },
  {
    path: ':leagueSlug/admins',
    redirectTo: `:leagueSlug/${LEAGUE_ORGANIZERS_PATH}`,
  },
  {
    path: `:leagueSlug/${ORGANIZER_INVITE_PATH}`,
    component: OrganizerInviteComponent,
    canActivate: [AuthGuard],
  },
  {
    path: ':leagueSlug/admin-invite',
    redirectTo: `:leagueSlug/${ORGANIZER_INVITE_PATH}`,
  },
  {
    path: ':leagueSlug/tournaments/new',
    component: TournamentCreateComponent,
    canActivate: [AuthGuard],
  },
  {
    path: `:leagueSlug/tournaments/:tournamentSlug/${ORGANIZER_INVITE_PATH}`,
    redirectTo: `:leagueSlug/${ORGANIZER_INVITE_PATH}`,
  },
  {
    path: `:leagueSlug/tournaments/:tournamentSlug/${TOURNAMENT_ACCESS_PATH}`,
    component: TournamentAccessComponent,
    canActivate: [AuthGuard],
  },
  {
    path: ':leagueSlug/tournaments/:tournamentSlug',
    component: TournamentLayoutComponent,
    children: [
      {
        path: '',
        component: TournamentLandingComponent,
      },
      {
        path: LEAGUE_ZONE_MANAGE_PATH,
        loadChildren: () =>
          import('./league-manage/league-manage.routes').then((m) => m.routes),
        canActivate: [leagueRoleGuard],
        data: { role: 'organizer' },
      },
      {
        path: 'rules',
        component: LeagueRulesOverviewComponent,
      },
      {
        path: 'tier-list',
        component: TierListComponent,
      },
      {
        path: 'tier-list/edit',
        component: TierListFormComponent,
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'tier-list/import',
        component: TierListImportComponent,
      },
      {
        path: 'tier-list/history',
        component: TierListHistoryComponent,
      },
      {
        path: 'tier-list/compare',
        component: TierListCompareComponent,
      },
      {
        path: TOURNAMENT_LOG_PATH,
        component: TournamentLogComponent,
      },
      {
        path: 'teams',
        component: LeagueTeamsComponent,
      },
      {
        path: 'teams/:teamSlug',
        component: LeagueTeamComponent,
      },
      {
        path: 'sign-up',
        component: LeagueSignUpComponent,
        canActivate: [signedInOrDemo],
      },
      {
        path: 'schedule',
        component: SchedulePageComponent,
      },
      {
        path: 'trades',
        component: LeagueTradesComponent,
      },
      {
        path: PLANNER_PATH,
        loadComponent: () =>
          import('../planner/planner.component').then(
            (m) => m.PlannerComponent,
          ),
        data: { planner: 'tournament' },
        resolve: { plannerSync: plannerSyncResolver },
      },
      {
        path: 'draft',
        canActivate: [tournamentDraftRedirect],
        children: [],
      },
      {
        path: 'pools',
        component: TournamentPoolsComponent,
      },
      {
        path: 'pools/:poolSlug',
        component: PoolDashboardComponent,
      },
      {
        path: 'matchups/:matchupSlug',
        component: LeagueMatchupComponent,
      },
      {
        path: 'matchups/:matchupSlug/breakdown',
        component: MatchupOverviewComponent,
        data: { matchup: LEAGUE_MATCHUP_PAGE },
      },
      {
        path: 'matchups/:matchupSlug/breakdown/teambuilder',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('@pdz/features/teambuilder/ui/teambuilder.component').then(
            (m) => m.TeambuilderComponent,
          ),
        data: { matchup: LEAGUE_MATCHUP_PAGE },
      },
      {
        path: STANDINGS_PATH,
        component: LeagueStandingsComponent,
      },
      {
        path: `${STANDINGS_PATH}/${STANDINGS_POKEMON_PATH}`,
        component: LeagueStandingsComponent,
        data: { standingsView: 'pokemon' },
      },
      {
        path: 'pools/:poolSlug/draft',
        component: LeagueDraftComponent,
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: POWER_RANKINGS_PATH,
        component: PowerRankingsComponent,
      },
      {
        path: `${POWER_RANKINGS_PATH}/:profileId`,
        component: SharedBallotComponent,
      },
      {
        path: `pools/:poolSlug/${POWER_RANKINGS_PATH}`,
        redirectTo: POWER_RANKINGS_PATH,
      },
      {
        path: 'pools/:poolSlug/tier-list',
        component: TierListComponent,
      },
      {
        path: 'drafts',
        redirectTo: 'pools',
        pathMatch: 'full',
      },
      {
        path: 'drafts/:poolSlug',
        redirectTo: 'pools/:poolSlug',
        pathMatch: 'full',
      },
      {
        path: 'drafts/:poolSlug/draft',
        redirectTo: 'pools/:poolSlug/draft',
      },
      {
        path: `drafts/:poolSlug/${POWER_RANKINGS_PATH}`,
        redirectTo: POWER_RANKINGS_PATH,
      },
      {
        path: 'drafts/:poolSlug/tier-list',
        redirectTo: 'pools/:poolSlug/tier-list',
      },
      {
        path: 'drafts/:poolSlug/teams',
        redirectTo: 'teams',
        pathMatch: 'full',
      },
      {
        path: 'drafts/:poolSlug/teams/:teamSlug',
        redirectTo: 'teams/:teamSlug',
        pathMatch: 'full',
      },
      {
        path: 'stages/:stageSlug/trades',
        component: LeagueTradesComponent,
      },
    ],
  },
];
