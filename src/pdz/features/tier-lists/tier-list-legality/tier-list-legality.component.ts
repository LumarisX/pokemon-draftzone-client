import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { PokemonComponent } from '@pdz/shared/data/pokemon/pokemon.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { RulesetLabelPipe } from '@pdz/shared/pipes/ruleset-label.pipe';
import { TierListLegality } from '../tier-list.model';
import { TierListService } from '../tier-list.service';

@Component({
  selector: 'pdz-tier-list-legality',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    PokemonComponent,
    RulesetLabelPipe,
    SkeletonLayoutComponent,
  ],
  templateUrl: './tier-list-legality.component.html',
  styleUrl: './tier-list-legality.component.scss',
})
export class TierListLegalityComponent implements OnInit {
  private readonly tierLists = inject(TierListService);

  protected readonly loaded = signal<TierListLegality | null>(null);
  protected readonly failed = signal(false);
  protected readonly showLeftOff = signal(false);

  protected readonly current = this.loaded.asReadonly();

  protected readonly unusedBans = computed(() => {
    const report = this.current();
    return report
      ? [...report.unusedBans.moves, ...report.unusedBans.abilities].join(', ')
      : '';
  });

  protected readonly leftOffNames = computed(
    () => this.current()?.leftOff.map((pokemon) => pokemon.name).join(', ') ?? '',
  );

  protected readonly clean = computed(() => {
    const report = this.current();
    return (
      !!report &&
      !report.notInRuleset.length &&
      !report.unusedBans.moves.length &&
      !report.unusedBans.abilities.length &&
      !report.emptyTiers.length
    );
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.tierLists.legality().subscribe({
      next: (report) => this.loaded.set(report),
      error: () => this.failed.set(true),
    });
  }
}
