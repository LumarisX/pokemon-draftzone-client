import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getTeamLogoSrc } from '@pdz/features/league-zone/league.util';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { RecordComponent } from '@pdz/shared/data/record/record.component';
import { TeamComponent } from '@pdz/shared/data/team/team.component';
import { RosterSpritesComponent } from '@pdz/shared/images/roster-sprites/roster-sprites.component';
import { CountdownComponent } from '@pdz/shared/time/countdown/countdown.component';
import { formatMatchTime } from '@pdz/shared/time/timezone';
import {
  DashboardRow,
  describeItem,
  ItemView,
  leagueLine,
  ordinal,
  rowLink,
} from '../dashboard.model';

const COUNTDOWN_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const EMPTY_ROSTER_SPOTS = 6;

type TimeView = { countdown: string | null; text: string | null };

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

  protected readonly name = computed(() => {
    const row = this.row();
    return row.team?.name ?? row.tournamentName ?? row.leagueName;
  });

  protected readonly logo = computed(() => {
    const row = this.row();
    return getTeamLogoSrc(row.team ? row.team.logo : row.logo) ?? null;
  });

  protected readonly meta = computed(() => {
    const row = this.row();
    const line = row.team ? leagueLine(row) : row.leagueName;
    return row.roles.organizer ? `${line} · Organizer` : line;
  });

  protected readonly spots = computed(() => {
    const row = this.row();
    if (!row.team) return 0;
    if (row.phase === 'drafting') return row.team.draft?.rosterSize ?? 0;
    if (row.phase === 'upcoming' && !row.team.pokemon.length)
      return EMPTY_ROSTER_SPOTS;
    return 0;
  });

  protected readonly items = computed(() => {
    const row = this.row();
    return row.items.map((item, index) => {
      const view = describeItem(item, row);
      return { id: `${item.kind}-${index}`, view, time: this.time(view) };
    });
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
