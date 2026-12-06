import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getLeagueLogoUrl } from '@pdz/features/league-zone/league.util';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { RosterSpritesComponent } from '@pdz/shared/images/roster-sprites/roster-sprites.component';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { CountdownComponent } from '@pdz/shared/time/countdown/countdown.component';
import { formatMatchTime } from '@pdz/shared/time/timezone';
import {
  DashboardRow,
  DashboardTeam,
  describeItem,
  itemTeamIndex,
  ItemView,
  leagueLine,
  ordinal,
  rowLink,
  teamLink,
} from '../dashboard.model';

const COUNTDOWN_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

type TimeView = { countdown: string | null; text: string | null };

type RowItem = { id: string; owner: number; view: ItemView; time: TimeView };

type TeamLine = {
  team: DashboardTeam;
  logo: string | null;
  link: unknown[];
  spots: number;
  hasRoster: boolean;
};

type Section = { key: string; team: TeamLine | null; items: RowItem[] };

function rosterSpots(team: DashboardTeam, rosterSize: number | null): number {
  if (team.phase === 'drafting') return rosterSize ?? team.draft?.rosterSize ?? 0;
  if (team.phase === 'upcoming' && !team.pokemon.length) return rosterSize ?? 0;
  return 0;
}

@Component({
  selector: 'pdz-dashboard-tournament-row',
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    CountdownComponent,
    RecordComponent,
    RosterSpritesComponent,
    TeamComponent,
    TeamLogoComponent,
  ],
  templateUrl: './dashboard-tournament-row.component.html',
  styleUrl: './dashboard-tournament-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardTournamentRowComponent {
  private readonly router = inject(Router);

  readonly row = input.required<DashboardRow>();

  protected readonly ordinal = ordinal;

  protected readonly link = computed(() => rowLink(this.row()));

  protected readonly name = computed(() => leagueLine(this.row()));

  protected readonly logo = computed(
    () => getLeagueLogoUrl(this.row().logo ?? undefined) ?? null,
  );

  protected readonly meta = computed(() => {
    const row = this.row();
    return [row.format, row.ruleset, row.roles.organizer ? 'Organizer' : null]
      .filter(Boolean)
      .join(' · ');
  });

  private readonly items = computed((): RowItem[] => {
    const row = this.row();
    return row.items.map((item, index) => {
      const view = describeItem(item, row);
      return {
        id: `${item.kind}-${index}`,
        owner: itemTeamIndex(item, row),
        view,
        time: this.time(view),
      };
    });
  });

  protected readonly sections = computed((): Section[] => {
    const row = this.row();
    const items = this.items();
    const tournament = items.filter((item) => item.owner < 0);
    return [
      ...(tournament.length
        ? [{ key: 'tournament', team: null, items: tournament }]
        : []),
      ...row.teams.map((team, index) => {
        const spots = rosterSpots(team, row.rosterSize);
        return {
          key: team.slug ?? `team-${index}`,
          team: {
            team,
            logo: getLeagueLogoUrl(team.logo ?? undefined) ?? null,
            link: teamLink(row, team),
            spots,
            hasRoster: team.pokemon.length > 0 || spots > 0,
          },
          items: items.filter((item) => item.owner === index),
        };
      }),
    ];
  });

  protected open(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    this.router.navigate(this.link());
  }

  private time(view: ItemView): TimeView {
    if (!view.when) return { countdown: null, text: null };
    const delta = new Date(view.when).getTime() - Date.now();
    if (delta > 0 && delta < COUNTDOWN_WINDOW_MS)
      return { countdown: view.when, text: null };
    return { countdown: null, text: formatMatchTime(view.when, view.exactTime) };
  }
}
