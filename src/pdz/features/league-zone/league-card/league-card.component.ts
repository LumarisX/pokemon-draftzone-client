import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LEAGUE_ZONE_PATH, TOURNAMENTS_PATH } from '@pdz/core/route-paths';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { getLeagueLogoUrl } from '@pdz/features/league-zone/league.util';
import {
  tournamentLinks,
  tournamentStatusText,
} from '@pdz/features/league-zone/tournament-status';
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
  private readonly rulesets = inject(RulesetLabels);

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
        ...tournamentLinks(base, tournament, league.role),
        link: base,
        details: [
          tournament.format,
          this.rulesets.label(tournament.ruleset),
          tournament.platforms?.join(', '),
          tournamentStatusText(tournament, this.locale),
        ]
          .filter((part) => !!part)
          .join(SEPARATOR),
      };
    });
  });

  protected open(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(this.link());
  }
}
