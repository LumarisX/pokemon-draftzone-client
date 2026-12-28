import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MatchupData } from '@pdz/features/drafts/matchup-overview/matchup-interface';
import { setNature, STATS } from '@pdz/sets';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonTypeComponent } from '@pdz/shared/data/pokemon-type/pokemon-type.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { MatchupStore } from '../state/matchup-store';
import { TeamStore } from '../state/team-store';
import { OpponentSetsComponent } from './opponent-sets.component';
import { MegaToggleComponent } from './mega-toggle.component';
import { SetHitComponent } from './set-hit.component';

@Component({
  selector: 'pdz-team-reference',
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    MegaToggleComponent,
    OpponentSetsComponent,
    PokemonTypeComponent,
    RouterLink,
    SegmentedComponent,
    SegmentedOptionComponent,
    SetHitComponent,
    SkeletonLayoutComponent,
    SpriteComponent,
  ],
  providers: [TeamStore, MatchupStore],
  templateUrl: './team-reference.component.html',
  styleUrl: './team-reference.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamReferenceComponent {
  readonly matchupId = input.required<string>();
  readonly data = input.required<MatchupData>();
  readonly show = input<{ readonly id: string } | null>(null);

  protected readonly builder = inject(MatchupStore);
  protected readonly store = this.builder.team;

  readonly viewing = computed(() => ({
    set: this.store.activeSet()?.id ?? null,
    foe: this.builder.target(),
  }));

  protected readonly members = computed(() =>
    this.store.usedSets().map((set) => ({
      id: set.id,
      name: this.store.displayName(set),
      shiny: set.shiny,
    })),
  );
  protected readonly facts = computed(() => {
    const set = this.store.activeSet();
    if (!set) return [];
    const names = this.store.names();
    const ability = this.builder.fighter(set)?.ability;
    return [
      { label: 'Item', value: set.item && names.item(set.item) },
      { label: 'Ability', value: ability && names.ability(ability) },
      { label: 'Nature', value: setNature(set)?.name },
      { label: 'Tera Type', value: set.teraType },
    ].map(({ label, value }) => ({ label, value: value || 'None' }));
  });
  protected readonly stats = computed(() => {
    const set = this.store.activeSet();
    const totals = this.store.activeStats();
    if (!set || !totals) return [];
    const nature = setNature(set);
    const moved = nature && nature.boost !== nature.drop ? nature : null;
    return STATS.map(({ id, name }) => ({
      id,
      name,
      value: totals[id],
      raised: moved?.boost === id,
      lowered: moved?.drop === id,
    }));
  });
  protected readonly moves = computed(() => {
    const set = this.store.activeSet();
    return set
      ? this.builder
          .movesOf(set)
          .map((move) => ({ move, hit: this.builder.deals().get(move.id) }))
      : [];
  });

  constructor() {
    effect(() => {
      const id = this.matchupId();
      const data = this.data();
      untracked(() => void this.builder.open({ type: 'matchup', id }, data));
    });
    effect(() => {
      const foe = this.show();
      if (!foe || !this.builder.ready()) return;
      untracked(() => this.builder.targetSpecies(foe.id));
    });
  }
}
