import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DISCORD_INVITE_URL } from '@pdz/core/external-links';
import { SUPPORT_PATH } from '@pdz/core/route-paths';
import {
  BELOW_LARGE,
  BELOW_SMALL,
  injectMediaQuery,
} from '@pdz/core/utils/media-query';
import { SpeedchartComponent } from '@pdz/features/drafts/matchup-overview/matchup/speedchart/speedchart.component';
import { OverviewComponent } from '@pdz/features/drafts/matchup-overview/widgets/overview/overview.component';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { DraftLiveComponent } from '@pdz/features/league-zone/tournaments/tournament-landing/draft-live/draft-live.component';
import { ABOUT_MATCHUP } from '@pdz/features/pages/about/about-matchup.data';
import { AboutOrganizerComponent } from '@pdz/features/pages/about/about-organizer.component';
import { AboutSampleDirective } from '@pdz/features/pages/about/about-sample.directive';
import {
  SAMPLE_GAME,
  TEAM_NAMES,
  teamLogo,
} from '@pdz/features/pages/about/about.fixtures';
import { ProfileBodyComponent } from '@pdz/features/profile/profile-body/profile-body.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import {
  MatchupComponent,
  MatchupTeam,
} from '@pdz/shared/data/matchup/matchup.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { KoRecapComponent } from '@pdz/shared/widgets/ko-score/ko-recap.component';
import { HomeDoorsComponent } from './home-doors.component';
import {
  HOME_CAREER_LINK,
  HOME_DRAFT_BASE,
  HOME_PROFILE,
  HOME_STEPS,
  HOME_TOOLS,
  homePool,
} from './home.data';

const PHONE_PICKS = 2;
const PHONE_ROSTER = 6;

@Component({
  selector: 'pdz-home',
  imports: [
    AboutOrganizerComponent,
    AboutSampleDirective,
    ButtonComponent,
    CardComponent,
    DraftLiveComponent,
    HomeDoorsComponent,
    IconComponent,
    KoRecapComponent,
    MatchupComponent,
    OverviewComponent,
    ProfileBodyComponent,
    RouterLink,
    SpeedchartComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly router = inject(Router);

  protected readonly phone = injectMediaQuery(BELOW_SMALL);
  protected readonly narrow = injectMediaQuery(BELOW_LARGE);

  protected readonly steps = HOME_STEPS;
  protected readonly tools = HOME_TOOLS;

  protected readonly now = Date.now();
  protected readonly pools = computed(() => [
    homePool(this.now, this.phone() ? PHONE_PICKS : undefined),
  ]);
  protected readonly draftBase = HOME_DRAFT_BASE;
  protected readonly matchup = ABOUT_MATCHUP;
  protected readonly rosters = computed(() =>
    this.phone()
      ? ABOUT_MATCHUP.summary.map((side) => ({
          ...side,
          team: side.team.slice(0, PHONE_ROSTER),
        }))
      : ABOUT_MATCHUP.summary,
  );
  protected readonly game = SAMPLE_GAME;
  protected readonly side1: MatchupTeam = {
    name: TEAM_NAMES.team1,
    logo: getTeamLogoSrc(teamLogo(TEAM_NAMES.team1)),
    score: 2,
    result: 'win',
  };
  protected readonly side2: MatchupTeam = {
    name: TEAM_NAMES.team2,
    logo: getTeamLogoSrc(teamLogo(TEAM_NAMES.team2)),
    score: 0,
    result: 'loss',
  };
  protected readonly sideNames = {
    side1: TEAM_NAMES.team1,
    side2: TEAM_NAMES.team2,
  };
  protected readonly profile = HOME_PROFILE;

  protected readonly discordUrl = DISCORD_INVITE_URL;
  protected readonly supportLink = ['/', SUPPORT_PATH];

  protected openSeason(): void {
    this.router.navigate(HOME_CAREER_LINK);
  }
}
