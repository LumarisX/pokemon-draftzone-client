import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  AI_POLICY_PATH,
  FIND_PATH,
  LEAGUE_ZONE_PATH,
  PLANNER_PATH,
  PRIVACY_PATH,
  TERMS_PATH,
  TOOLS_PATH,
} from '@pdz/core/route-paths';
import { draftLinks } from '@pdz/features/drafts/draft-area';
import { LeagueCardComponent } from '@pdz/features/league-zone/league-card/league-card.component';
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
import {
  ROSTERS,
  SAMPLE_JOINED,
  SAMPLE_LEAGUES,
  SAMPLE_PICKS,
  TEAM_NAMES,
} from './about-lab.fixtures';
import { AboutCostComponent } from './about-cost.component';
import { AboutPerk, AboutPerksComponent } from './about-perks.component';
import { AboutPrepComponent, Moment } from './about-prep.component';
import { AboutSampleDirective } from './about-sample.directive';
import { AboutSampleRowComponent } from './about-sample-row.component';
import { AboutSeasonComponent } from './about-season.component';
import { AboutTrackComponent } from './about-track.component';

@Component({
  selector: 'pdz-about-preview',
  imports: [
    AboutCostComponent,
    AboutPerksComponent,
    AboutPrepComponent,
    AboutSampleDirective,
    AboutSampleRowComponent,
    AboutSeasonComponent,
    AboutTrackComponent,
    ButtonComponent,
    CardComponent,
    IconComponent,
    LeagueCardComponent,
    MatchupComponent,
    PageHeaderComponent,
    PokemonComponent,
    RosterSpritesComponent,
    RouterLink,
  ],
  templateUrl: './about-preview.component.html',
  styleUrl: './about-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPreviewComponent {
  readonly hostingOpen = input(false);

  protected readonly discordUrl = 'https://discord.gg/sQUEBW4UVx';
  protected readonly supportUrl =
    'https://shop.pokemondraftzone.com/pages/join-support';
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

  protected readonly moment = signal<Moment>('match');
  private readonly signedUp = signal<readonly string[]>([]);
  private readonly joinedSlug = signal(SAMPLE_LEAGUES[0].leagueSlug);

  protected readonly leagues = computed(() =>
    SAMPLE_LEAGUES.map((league) => ({
      ...league,
      tournaments: league.tournaments.map((tournament) => ({
        ...tournament,
        applied: this.signedUp().includes(league.leagueSlug),
      })),
    })),
  );

  private readonly joinedLeague = computed(
    () =>
      SAMPLE_LEAGUES.find((league) => league.leagueSlug === this.joinedSlug()) ??
      SAMPLE_LEAGUES[0],
  );

  protected readonly joined = computed(() => {
    const league = this.joinedLeague();
    const [tournament] = league.tournaments;
    return {
      ...SAMPLE_JOINED,
      leagueName: league.name,
      tournamentName: tournament.name,
      format: tournament.format,
      ruleset: tournament.ruleset,
    };
  });

  protected readonly joinedLabel = computed(() =>
    this.signedUp().includes(this.joinedSlug())
      ? `You're in ${this.joinedLeague().name}, and it's your pick`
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
    score: 2,
    result: 'win',
  };
  protected readonly side2: MatchupTeam = {
    name: TEAM_NAMES.team2,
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
    this.joinedSlug.set(slug);
    if (href?.endsWith('/sign-up'))
      this.signedUp.update((slugs) => [...slugs, slug]);
    this.jump('joined-league');
    document.getElementById('joined-league')?.focus({ preventScroll: true });
  }

  protected show(moment: Moment): void {
    this.moment.set(moment);
    this.jump('play-in-a-league');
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
