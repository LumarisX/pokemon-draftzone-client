import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  LEAGUE_ZONE_MANAGE_PATH,
  LEAGUE_ZONE_PATH,
  TOURNAMENTS_PATH,
} from '@pdz/core/route-paths';
import { League } from '@pdz/features/league-zone/league.interface';
import { getLeagueLogoUrl } from '@pdz/features/league-zone/league.util';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { LeagueCardHeadComponent } from './league-card-head.component';

const SEPARATOR = ' · ';

@Component({
  selector: 'pdz-league-card',
  imports: [RouterLink, ButtonComponent, CardComponent, LeagueCardHeadComponent],
  templateUrl: './league-card.component.html',
  styleUrl: './league-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueCardComponent {
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);

  readonly league = input.required<League.DirectoryLeague>();
  readonly headingLevel = input(2);

  protected readonly link = computed(() => [
    '/',
    LEAGUE_ZONE_PATH,
    this.league().leagueSlug,
  ]);

  protected readonly logo = computed(
    () => getLeagueLogoUrl(this.league().logo ?? undefined) ?? null,
  );

  protected readonly title = computed(() => [
    { label: this.league().name, link: this.link() },
  ]);

  protected readonly tournaments = computed(() => {
    const league = this.league();
    return league.tournaments.map((tournament) => {
      const base = [...this.link(), TOURNAMENTS_PATH, tournament.tournamentSlug];
      return {
        ...tournament,
        link: base,
        teamLink: tournament.teamSlug
          ? [...base, 'teams', tournament.teamSlug]
          : null,
        manageLink: league.role ? [...base, LEAGUE_ZONE_MANAGE_PATH] : null,
        signUpLink:
          tournament.status === 'signups' &&
          !tournament.teamSlug &&
          !tournament.applied
            ? [...base, 'sign-up']
            : null,
        details: [tournament.format, tournament.ruleset, this.statusText(tournament)]
          .filter((part) => !!part)
          .join(SEPARATOR),
      };
    });
  });

  protected open(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(this.link());
  }

  private statusText(tournament: League.DirectoryTournament): string {
    switch (tournament.status) {
      case 'signups':
        return tournament.signUpDeadline
          ? `Sign-ups close ${this.day(tournament.signUpDeadline)}`
          : 'Signing up';
      case 'drafting':
        return 'Drafting';
      case 'season':
        return 'In season';
      case 'upcoming':
        return tournament.draftStart &&
          new Date(tournament.draftStart).getTime() > Date.now()
          ? `Draft starts ${this.day(tournament.draftStart)}`
          : 'Upcoming';
      case 'between':
        return 'No active tournament';
    }
  }

  private day(value: string): string {
    return formatDate(value, 'MMM d', this.locale);
  }
}
