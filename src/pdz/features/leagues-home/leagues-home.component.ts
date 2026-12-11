import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  FIND_PATH,
  LEAGUE_ZONE_PATH,
  PROFILE_PATH,
} from '@pdz/core/route-paths';
import { injectAddLeague } from '@pdz/features/league-zone/dialogs/add-league-dialog/add-league-dialog.component';
import { LeagueCardComponent } from '@pdz/features/league-zone/league-card/league-card.component';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { LeaguesHome } from './leagues-home.model';
import { LeaguesHomeService } from './leagues-home.service';
import { HubSectionComponent } from './section/hub-section.component';
import { TournamentRowComponent } from './tournament-row/tournament-row.component';

@Component({
  selector: 'pdz-leagues-home',
  imports: [
    RouterLink,
    ButtonComponent,
    EmptyStateComponent,
    HubSectionComponent,
    LeagueCardComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
    TournamentRowComponent,
  ],
  templateUrl: './leagues-home.component.html',
  styleUrl: './leagues-home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaguesHomeComponent {
  private readonly homeService = inject(LeaguesHomeService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly addLeague = injectAddLeague();
  protected readonly findLink = ['/', LEAGUE_ZONE_PATH, FIND_PATH];
  protected readonly profileLink = ['/', PROFILE_PATH];

  protected readonly home = signal<LeaguesHome | null>(null);
  protected readonly failed = signal(false);

  protected readonly leagues = computed(() => this.home()?.leagues ?? []);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.home.set(null);
    this.homeService
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (home) => this.home.set(home),
        error: () => this.failed.set(true),
      });
  }
}
