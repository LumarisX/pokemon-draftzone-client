import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { RulesetLabels } from '@pdz/core/services/ruleset-labels.service';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { TierListActionsComponent } from '../tier-list-actions/tier-list-actions.component';
import { canEditTierList } from '../tier-list.model';
import { TierListSummary } from '../tier-list.service';

const SEPARATOR = ' · ';

const VISIBILITY = {
  private: { label: 'Private', icon: 'lock' },
  unlisted: { label: 'Unlisted', icon: 'link' },
  public: { label: 'Public', icon: 'public' },
} as const;

@Component({
  selector: 'pdz-tier-list-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    CardComponent,
    IconComponent,
    SpriteComponent,
    TierListActionsComponent,
    TooltipDirective,
  ],
  templateUrl: './tier-list-card.component.html',
  styleUrl: './tier-list-card.component.scss',
})
export class TierListCardComponent {
  private readonly router = inject(Router);
  private readonly rulesets = inject(RulesetLabels);

  readonly list = input.required<TierListSummary>();
  readonly removed = output<void>();

  protected readonly link = computed(() => [
    '/',
    TIER_LIST_PATH,
    this.list().slug,
  ]);
  protected readonly visibility = computed(() =>
    canEditTierList(this.list().access)
      ? VISIBILITY[this.list().visibility]
      : null,
  );
  protected readonly facts = computed(() => {
    const { format, ruleset, access, authorName } = this.list();
    return [
      format,
      this.rulesets.label(ruleset),
      access !== 'manage' && authorName ? `by ${authorName}` : null,
    ]
      .filter((fact) => !!fact)
      .join(SEPARATOR);
  });
  protected readonly tiers = computed(() => {
    const tiers = this.list().preview ?? [];
    const priced = tiers.some((tier) => tier.cost);
    return tiers.map(({ name, cost, pokemon }) => ({
      label: priced ? cost : name,
      pokemon,
    }));
  });

  protected open(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button, pdz-menu')) return;
    void this.router.navigate(this.link());
  }
}
