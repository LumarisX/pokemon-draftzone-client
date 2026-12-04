import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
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
import { PokemonLeadersComponent } from '../pokemon-leaders/pokemon-leaders.component';
import {
  PokemonRow,
  narrowWindow,
  pokemonRows,
  pokemonSlots,
  roundName,
  stageRoundCount,
} from '../standings.model';

type SortKey = 'tier' | 'brought' | 'kills' | 'deaths' | 'diff';
type Grouping = 'team' | 'combined';

const SORT_KEYS: SortKey[] = ['tier', 'brought', 'kills', 'deaths', 'diff'];

function sortValue(row: PokemonRow, key: SortKey): number {
  return key === 'tier'
    ? (row.tierRank ?? Number.MAX_SAFE_INTEGER)
    : row.record[key];
}

@Component({
  selector: 'pdz-pokemon-standings',
  imports: [
    ButtonComponent,
    DiffComponent,
    PokemonComponent,
    PokemonLeadersComponent,
    ResultBoxComponent,
    RouterLink,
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
  readonly teamTable = input<League.TeamStandingsTable | null>(null);
  readonly rounds = input<readonly { name: string }[]>([]);
  readonly latestRound = input(-1);
  readonly ownTeamId = input<string | null>(null);
  readonly tournamentBase = input<string[] | null>(null);
  readonly pageSize = input(25);

  readonly sort = signal<{ key: SortKey; descending: boolean }>({
    key: 'kills',
    descending: true,
  });
  readonly grouping = signal<Grouping>('team');
  readonly expanded = signal(false);

  protected readonly roundCount = computed(() => {
    const table = this.teamTable();
    return table ? stageRoundCount(table) : 0;
  });

  protected readonly roundHeads = computed(() => {
    const count = this.roundCount();
    const { start, end } = narrowWindow(count, this.latestRound());
    return Array.from({ length: count }, (_, index) => ({
      number: index + 1,
      name: roundName(this.rounds(), index),
      narrow: index >= start && index <= end,
      latest: index === this.latestRound(),
    }));
  });

  private readonly teamResults = computed(
    () =>
      new Map(
        (this.teamTable()?.teams ?? []).map((team) => [team.id, team.results]),
      ),
  );

  protected readonly grouped = computed(() =>
    pokemonRows(this.standingData(), this.grouping() === 'combined'),
  );

  private readonly sorted = computed(() => {
    const { key, descending } = this.sort();
    const direction = descending ? -1 : 1;
    return [...this.grouped()].sort(
      (a, b) =>
        (sortValue(a, key) - sortValue(b, key)) * direction ||
        b.record.kills - a.record.kills ||
        b.record.diff - a.record.diff ||
        a.record.brought - b.record.brought,
    );
  });

  readonly total = computed(() => this.sorted().length);

  readonly rows = computed(() => {
    const combined = this.grouping() === 'combined';
    const own = combined ? null : this.ownTeamId();
    const results = this.teamResults();
    const rows = this.expanded()
      ? this.sorted()
      : this.sorted().slice(0, this.pageSize());
    return rows.map((row) => ({
      ...row,
      you: !!own && row.teamId === own,
      slots: pokemonSlots(
        row,
        combined ? null : (results.get(row.teamId ?? '') ?? null),
        this.rounds(),
        this.roundCount(),
        this.latestRound(),
      ),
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

  protected matchupLink(slug: string | null): string[] | null {
    const base = this.tournamentBase();
    return base && slug ? [...base, 'matchups', slug] : null;
  }
}
