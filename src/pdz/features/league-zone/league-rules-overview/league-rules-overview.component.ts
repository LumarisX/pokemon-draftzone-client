import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { injectIsOrganizer } from '@pdz/features/league-zone/organizer-access';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { PageSectionsComponent } from '@pdz/shared/layout/page-sections/page-sections.component';
import { rulesTopics, topicLinks } from './rules-page.model';
import { RulesTopicsComponent } from './rules-topics.component';
import { RulesPage } from './rules.types';

@Component({
  selector: 'pdz-league-rules-overview',
  imports: [
    RouterLink,
    ButtonComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    PageSectionsComponent,
    RulesTopicsComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './league-rules-overview.component.html',
  styleUrl: './league-rules-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueRulesOverviewComponent {
  private readonly leagueZoneService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isOrganizer = injectIsOrganizer();

  private readonly page = signal<RulesPage | null>(null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly topics = computed(() => {
    const page = this.page();
    return page && rulesTopics(page);
  });
  protected readonly links = computed(() => topicLinks(this.topics() ?? []));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.leagueZoneService
      .getRulesPage()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.page.set(page),
        error: (err) =>
          this.loadError.set(apiErrorMessage(err, 'Could not load the rules.')),
      });
  }
}
