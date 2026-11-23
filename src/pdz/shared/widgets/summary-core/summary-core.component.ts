import { AsyncPipe } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BehaviorSubject, combineLatest, map } from 'rxjs';
import {
  formatScore,
  SCORES,
  ScoreKey,
  Stat,
  StatScores,
  StatsTable,
} from '@pdz/shared/data';
import {
  Summary,
  SummaryPokemon,
} from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { SliderComponent } from '@pdz/shared/inputs/slider/slider.component';
import { scoreColor, typeColor } from '@pdz/core/utils/styling';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';

type StatKey = Stat | 'bst' | ScoreKey;
type AggregateKey = 'mean' | 'median' | 'max';

interface StatColumn {
  key: StatKey;
  label: string;
  icon?: string;
  score: boolean;
  start: boolean;
  end: boolean;
}

interface ActiveForme {
  name: string;
  types: string[];
  abilities: string[];
  baseStats: StatsTable;
  bst: number;
  scores?: StatScores;
}

const BASE_COLUMNS: { key: Stat | 'bst'; label: string }[] = [
  { key: 'hp', label: 'HP' },
  { key: 'atk', label: 'ATK' },
  { key: 'def', label: 'DEF' },
  { key: 'spa', label: 'SPA' },
  { key: 'spd', label: 'SPD' },
  { key: 'spe', label: 'SPE' },
  { key: 'bst', label: 'BST' },
];

function columnGroup(
  entries: readonly { key: StatKey; label: string; icon?: string }[],
  score: boolean,
): StatColumn[] {
  return entries.map((entry, index) => ({
    ...entry,
    score,
    start: index === 0,
    end: index === entries.length - 1,
  }));
}

interface SortState {
  active: string;
  direction: 'asc' | 'desc';
}

@Component({
  selector: 'pdz-summary-core',
  templateUrl: './summary-core.component.html',
  styleUrl: './summary-core.component.scss',
  imports: [
    AsyncPipe,
    FormsModule,
    SpriteComponent,
    SliderComponent,
    PokemonTypeComponent,
    IconComponent,
    TooltipDirective,
  ],
})
export class SummaryCoreComponent {
  baseValue: number = 80;
  private summaryData = new BehaviorSubject<Summary | null>(null);

  currentSort: SortState = { active: 'spe', direction: 'desc' };
  sortSubject = new BehaviorSubject<SortState>(this.currentSort);

  readonly statColumns: StatColumn[] = [
    ...columnGroup(BASE_COLUMNS, false),
    ...columnGroup(SCORES, true),
  ];

  readonly aggregateRows: { key: AggregateKey; label: string }[] = [
    { key: 'mean', label: 'Average' },
    { key: 'median', label: 'Median' },
    { key: 'max', label: 'Max' },
  ];

  @Input()
  set summary(value: Summary | undefined | null) {
    if (!value) {
      return;
    }
    this.summaryData.next(value);
  }

  get summary(): Summary | null {
    return this.summaryData.getValue();
  }

  readonly sortedTeam$ = combineLatest([
    this.summaryData.asObservable(),
    this.sortSubject.asObservable(),
  ]).pipe(
    map(([summary, sort]) => {
      if (!summary?.team) return [];
      const teamData = [...summary.team];
      const isAsc = sort.direction === 'asc';

      return teamData.sort((a, b) => {
        const aValue = this.getStatValue(a, sort.active);
        const bValue = this.getStatValue(b, sort.active);
        const comparison = aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
        return comparison * (isAsc ? 1 : -1);
      });
    }),
  );

  public readonly typeColor = typeColor;

  toggleSort(active: string): void {
    let direction: 'asc' | 'desc';
    if (this.currentSort.active === active) {
      direction = this.currentSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
      direction = active === 'name' ? 'asc' : 'desc';
    }
    this.currentSort = { active, direction };
    this.sortSubject.next(this.currentSort);
  }

  activeForme(pokemon: SummaryPokemon): ActiveForme {
    const index = pokemon.formeIndex ?? 0;
    const forme = index > 0 ? pokemon.draftFormes?.[index - 1] : undefined;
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

  setFormeIndex(pokemon: SummaryPokemon, index: number): void {
    pokemon.formeIndex = index;
  }

  statValue(source: ActiveForme, key: StatKey): number | undefined {
    if (key === 'bst') return source.bst;
    if (this.isScore(key)) return source.scores?.[key];
    return source.baseStats[key];
  }

  statText(source: ActiveForme, key: StatKey): string | number | undefined {
    return this.textFor(key, this.statValue(source, key));
  }

  aggregateText(row: AggregateKey, key: StatKey): string | number | undefined {
    return this.textFor(key, this.aggregateValue(row, key));
  }

  private textFor(
    key: StatKey,
    value: number | undefined,
  ): string | number | undefined {
    return this.isScore(key) ? formatScore(value) : value;
  }

  statCellColor(source: ActiveForme, key: StatKey): string | undefined {
    return this.colorFor(key, this.statValue(source, key));
  }

  aggregateValue(row: AggregateKey, key: StatKey): number | undefined {
    const team = this.summary?.team;
    if (!team?.length) return undefined;

    const values = team
      .map((pokemon) => this.statValue(this.activeForme(pokemon), key))
      .filter((value): value is number => value !== undefined);
    if (!values.length) return undefined;

    const round = this.isScore(key) ? (value: number) => value : Math.round;
    switch (row) {
      case 'mean':
        return round(
          values.reduce((sum, value) => sum + value, 0) / values.length,
        );
      case 'median': {
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0
          ? round((sorted[mid - 1] + sorted[mid]) / 2)
          : sorted[mid];
      }
      case 'max':
        return Math.max(...values);
    }
  }

  aggregateColor(row: AggregateKey, key: StatKey): string | undefined {
    return this.colorFor(key, this.aggregateValue(row, key));
  }

  private colorFor(key: StatKey, value: number | undefined): string | undefined {
    if (this.isScore(key)) return scoreColor(value);
    return key === 'bst' ? this.bstColor(value) : this.statColor(value);
  }

  private isScore(key: StatKey): key is ScoreKey {
    return SCORES.some((score) => score.key === key);
  }

  statColor(statValue: number | undefined): string | undefined {
    if (statValue === undefined) return undefined;
    const diff = statValue - this.baseValue;
    if (Math.abs(diff) <= 7) return 'var(--pdz-color-scale-neutral)';
    const sign = diff > 0 ? 'positive' : 'negative';
    const level = Math.min(Math.floor((Math.abs(diff) - 8) / 15) + 1, 5);
    return `var(--pdz-color-scale-${sign}-${level})`;
  }

  bstColor(bstValue: number | undefined): string | undefined {
    if (bstValue === undefined) return undefined;
    const diff = bstValue - this.baseValue * 6;
    if (diff > -25 && diff <= 0) return 'var(--pdz-color-scale-neutral)';
    const sign = diff > 0 ? 'positive' : 'negative';
    let level: number;
    if (diff > 0) {
      level = Math.floor(diff / 25) + 1;
    } else {
      level = Math.floor((Math.abs(diff) - 1) / 25) + 1;
    }
    return `var(--pdz-color-scale-${sign}-${Math.min(level, 7)})`;
  }

  private getStatValue(pokemon: SummaryPokemon, stat: string): number | string {
    if (stat === 'name') return this.activeForme(pokemon).name;
    return this.statValue(this.activeForme(pokemon), stat as StatKey) ?? -1;
  }
}
