import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Summary,
  SummaryPokemon,
} from '@pdz/features/drafts/matchup-overview/matchup-interface';
import {
  StatTableEntry,
  StatTableKey,
  StatTableSort,
  statTableValue,
} from '@pdz/shared/data/stat-table/stat-table';
import { StatTableFootComponent } from '@pdz/shared/data/stat-table/stat-table-foot.component';
import { StatTableRowComponent } from '@pdz/shared/data/stat-table/stat-table-row.component';
import { StatTableComponent } from '@pdz/shared/data/stat-table/stat-table.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { SliderComponent } from '@pdz/shared/inputs/slider/slider.component';

type SummaryRow = {
  pokemon: SummaryPokemon;
  formeIndex: number;
  entry: StatTableEntry;
};

@Component({
  selector: 'pdz-summary-core',
  templateUrl: './summary-core.component.html',
  styleUrl: './summary-core.component.scss',
  imports: [
    FormsModule,
    SpriteComponent,
    SliderComponent,
    StatTableComponent,
    StatTableRowComponent,
    StatTableFootComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SummaryCoreComponent {
  readonly summary = input<Summary | null | undefined>();

  readonly neutral = signal(80);
  readonly sort = signal<StatTableSort>({ active: 'spe', direction: 'desc' });

  private readonly formes = linkedSignal<
    Summary | null | undefined,
    ReadonlyMap<number, number>
  >({
    source: this.summary,
    computation: () => new Map(),
  });

  private readonly rows = computed<SummaryRow[]>(() => {
    const formes = this.formes();
    return (this.summary()?.team ?? []).map((pokemon) => {
      const formeIndex = formes.get(pokemon.index) ?? pokemon.formeIndex ?? 0;
      return { pokemon, formeIndex, entry: activeForme(pokemon, formeIndex) };
    });
  });

  readonly entries = computed(() => this.rows().map((row) => row.entry));

  readonly sortedRows = computed(() => {
    const { active, direction } = this.sort();
    const mult = direction === 'asc' ? 1 : -1;
    return [...this.rows()].sort((a, b) => {
      const aValue = sortValue(a.entry, active);
      const bValue = sortValue(b.entry, active);
      return (aValue < bValue ? -1 : aValue > bValue ? 1 : 0) * mult;
    });
  });

  toggleSort(active: string): void {
    this.sort.update((current) => ({
      active,
      direction:
        current.active === active
          ? current.direction === 'asc'
            ? 'desc'
            : 'asc'
          : active === 'name'
            ? 'asc'
            : 'desc',
    }));
  }

  setFormeIndex(pokemon: SummaryPokemon, index: number): void {
    this.formes.update((formes) => new Map(formes).set(pokemon.index, index));
  }
}

function activeForme(
  pokemon: SummaryPokemon,
  formeIndex: number,
): StatTableEntry {
  const forme = formeIndex > 0 ? pokemon.draftFormes?.[formeIndex - 1] : undefined;
  if (!forme) return pokemon;
  return {
    name: forme.name,
    types: forme.types ?? pokemon.types,
    abilities: forme.abilities ?? pokemon.abilities,
    baseStats: forme.baseStats ?? pokemon.baseStats,
    bst: forme.bst ?? pokemon.bst,
    scores: forme.scores ?? pokemon.scores,
  };
}

function sortValue(entry: StatTableEntry, key: string): number | string {
  if (key === 'name') return entry.name;
  return statTableValue(entry, key as StatTableKey) ?? -1;
}
