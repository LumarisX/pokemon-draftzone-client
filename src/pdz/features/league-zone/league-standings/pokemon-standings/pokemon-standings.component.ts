import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { League } from '@pdz/features/league-zone/league.interface';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DiffComponent } from '@pdz/shared/data/diff/diff.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { ResultBoxComponent } from '@pdz/shared/data/result-box/result-box.component';
import { SortHeaderComponent } from '@pdz/shared/data/sort/sort-header.component';
import { Sort, SortDirective } from '@pdz/shared/data/sort/sort.directive';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { PokemonRow, pokemonRows } from '../standings.model';

type SortKey = 'brought' | 'kills' | 'deaths' | 'diff';
type Grouping = 'team' | 'combined';

const SORT_KEYS: SortKey[] = ['brought', 'kills', 'deaths', 'diff'];

@Component({
  selector: 'pdz-pokemon-standings',
  imports: [
    ButtonComponent,
    DiffComponent,
    PokemonComponent,
    ResultBoxComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SortDirective,
    SortHeaderComponent,
    TeamLogoComponent,
    TooltipDirective,
  ],
  templateUrl: './pokemon-standings.component.html',
  styleUrl: './pokemon-standings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PokemonStandingsComponent {
  readonly standingData = input.required<League.PokemonStanding[]>();
  readonly ownTeamId = input<string | null>(null);
  readonly pageSize = input(25);

  readonly sort = signal<{ key: SortKey; descending: boolean }>({
    key: 'kills',
    descending: true,
  });
  readonly grouping = signal<Grouping>('team');
  readonly expanded = signal(false);

  private readonly sorted = computed(() => {
    const { key, descending } = this.sort();
    const direction = descending ? -1 : 1;
    return pokemonRows(this.standingData(), this.grouping() === 'combined').sort(
      (a, b) =>
        (a.record[key] - b.record[key]) * direction ||
        b.record.diff - a.record.diff ||
        a.record.brought - b.record.brought,
    );
  });

  readonly total = computed(() => this.sorted().length);

  readonly rows = computed(() => {
    const own = this.grouping() === 'team' ? this.ownTeamId() : null;
    const rows = this.expanded()
      ? this.sorted()
      : this.sorted().slice(0, this.pageSize());
    return rows.map((row) => ({
      ...row,
      you: !!own && row.teamId === own,
    }));
  });

  onSort(sort: Sort): void {
    const key = SORT_KEYS.find((candidate) => candidate === sort.active);
    if (!key) return;
    this.sort.set({ key, descending: sort.direction !== 'asc' });
  }

  setGrouping(grouping: Grouping | undefined): void {
    if (grouping) this.grouping.set(grouping);
  }

  trackRow(row: PokemonRow): string {
    return `${row.id}:${row.teamId ?? row.teamName}`;
  }

  teamNames(row: PokemonRow): string {
    return row.teams.map((team) => team.name).join(', ');
  }
}
