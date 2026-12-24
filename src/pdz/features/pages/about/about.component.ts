import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { demoPageLink } from '@pdz/core/demo/demo-league';
import { tourStepLink } from '@pdz/core/demo/demo-tours';
import { DISCORD_INVITE_URL } from '@pdz/core/external-links';
import {
  AI_POLICY_PATH,
  FIND_PATH,
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  PRIVACY_PATH,
  SUPPORT_PATH,
  TERMS_PATH,
  TOOLS_PATH,
} from '@pdz/core/route-paths';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { LeagueCardComponent } from '@pdz/features/league-zone/league-card/league-card.component';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { TournamentRowComponent } from '@pdz/features/leagues-home/tournament-row/tournament-row.component';
import { injectCanCreateLeague } from '@pdz/features/league-zone/hosting-access';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import {
  MatchupComponent,
  MatchupTeam,
} from '@pdz/shared/data/matchup/matchup.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { RosterSpritesComponent } from '@pdz/shared/images/roster-sprites/roster-sprites.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import {
  ROSTERS,
  SAMPLE_JOINED,
  SAMPLE_LEAGUES,
  SAMPLE_PICKS,
  TEAM_NAMES,
  teamLogo,
} from './about.fixtures';
import { AboutCostComponent } from './about-cost.component';
import { AboutPerk, AboutPerksComponent } from './about-perks.component';
import { AboutPrepComponent } from './about-prep.component';
import { AboutSampleDirective } from './about-sample.directive';
import { AboutSeasonComponent } from './about-season.component';
import { AboutTrackComponent } from './about-track.component';

const JOINED_SLUG = SAMPLE_LEAGUES[0].leagueSlug;

@Component({
  selector: 'pdz-about',
  imports: [
    AboutCostComponent,
    AboutPerksComponent,
    AboutPrepComponent,
    AboutSampleDirective,
    AboutSeasonComponent,
    AboutTrackComponent,
    ButtonComponent,
    CardComponent,
    IconComponent,
    LeagueCardComponent,
    MatchupComponent,
    PageComponent,
    PageHeaderComponent,
    PokemonComponent,
    RosterSpritesComponent,
    RouterLink,
    TournamentRowComponent,
  ],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
  host: { '(click)': 'keepPlace($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutComponent {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  protected readonly canHost = injectCanCreateLeague();

  protected readonly demoLink = demoPageLink('coach', null, '');
  protected readonly tours = {
    new: tourStepLink({ tour: 'new', index: 0 }),
    league: tourStepLink({ tour: 'league', index: 0 }),
    organizer: tourStepLink({ tour: 'organizer', index: 0 }),
  };

  protected readonly discordUrl = DISCORD_INVITE_URL;
  protected readonly supportLink = ['/', SUPPORT_PATH];
  protected readonly findLink = ['/', LEAGUE_ZONE_PATH, FIND_PATH];
  protected readonly trackLink = draftLinks('').create;
  protected readonly newLeagueLink = ['/', LEAGUE_ZONE_PATH, 'new'];
  protected readonly toolsLink = ['/', TOOLS_PATH];
  protected readonly quickMatchupLink = ['/', TOOLS_PATH, 'quick-matchup'];
  protected readonly plannerLink = ['/', PLANNER_PATH];
  protected readonly legalLinks = [
    { label: 'Privacy Policy', link: ['/', PRIVACY_PATH] },
    { label: 'Terms of Service', link: ['/', TERMS_PATH] },
    { label: 'AI Use Policy', link: ['/', AI_POLICY_PATH] },
  ];

  protected readonly jumps = [
    { id: 'how-draft-works', label: 'New to Draft' },
    { id: 'find-a-league', label: 'Find a League' },
    { id: 'track-any-league', label: 'Track Any League' },
    { id: 'play-in-a-league', label: 'Play in a League' },
    { id: 'run-a-league', label: 'Run a League' },
    { id: 'what-it-costs', label: 'What It Costs' },
  ];

  private readonly signedUp = signal<readonly string[]>([]);

  protected readonly leagues = computed(() =>
    SAMPLE_LEAGUES.map((league) => ({
      ...league,
      tournaments: league.tournaments.map((tournament) => ({
        ...tournament,
        applied: this.signedUp().includes(league.leagueSlug),
      })),
    })),
  );

  protected readonly joined = SAMPLE_JOINED;

  protected readonly joinedLabel = computed(() =>
    this.signedUp().includes(JOINED_SLUG)
      ? `You're in ${SAMPLE_JOINED.leagueName}, and it's your pick`
      : "Once you're in, it looks like this",
  );

  protected readonly joinPerks: readonly AboutPerk[] = [
    {
      title: 'Draft Live From Anywhere',
      text: "Picks show up the moment they're made. Queue yours ahead and it drafts for you.",
    },
    {
      title: 'A Page for Every Match',
      text: 'Prep for it, chat with your opponent and send in the score, all in one spot.',
    },
    {
      title: 'Wins That Stick Around',
      text: 'Achievements, career stats and a Hall of Fame outlast the season.',
    },
  ];

  protected readonly names = TEAM_NAMES;
  protected readonly rosters = ROSTERS;
  protected readonly picks = SAMPLE_PICKS;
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

  constructor() {
    const fragment = inject(ActivatedRoute).snapshot.fragment;
    afterNextRender(() => {
      if (fragment) document.getElementById(fragment)?.scrollIntoView();
    });
  }

  protected tryLeague(slug: string, href: string | null): void {
    if (href?.endsWith('/sign-up')) {
      this.signedUp.update((slugs) => [...slugs, slug]);
      if (slug !== JOINED_SLUG) return;
    }
    this.jump('joined-league');
    document.getElementById('joined-league')?.focus({ preventScroll: true });
  }

  protected keepPlace(event: Event): void {
    const link = (event.target as Element).closest('a:not([target])');
    const section = link?.closest('section[id]');
    if (section) this.returnTo(section.id);
  }

  private returnTo(id: string): void {
    const [path] = this.location.path().split('#');
    this.location.replaceState(`${path}#${id}`, '', this.location.getState());
  }

  protected openPrep(): void {
    this.returnTo('track-any-league');
    this.router.navigate(
      demoPageLink('coach', 'mid-season', 'matchups/week-5-4/breakdown'),
    );
  }

  protected jump(id: string): void {
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
}
