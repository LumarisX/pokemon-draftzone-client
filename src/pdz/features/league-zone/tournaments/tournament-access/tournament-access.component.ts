import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LEAGUE_ZONE_PATH, TOURNAMENTS_PATH } from '@pdz/core/route-paths';
import { toApiError } from '@pdz/core/services/api-error';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';

export const INVALID_INVITE_CODE = 'TRN-037';

@Component({
  selector: 'pdz-tournament-access',
  templateUrl: './tournament-access.component.html',
  imports: [
    RouterLink,
    ButtonComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentAccessComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly leagueService = inject(LeagueZoneService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly leagueSlug =
    this.route.snapshot.paramMap.get('leagueSlug') ?? '';
  private readonly tournamentSlug =
    this.route.snapshot.paramMap.get('tournamentSlug') ?? '';
  private readonly token = this.route.snapshot.queryParamMap.get('token');

  protected readonly failure = signal<'invalid' | 'error' | null>(null);

  protected readonly leagueLink = ['/', LEAGUE_ZONE_PATH, this.leagueSlug];

  ngOnInit(): void {
    this.claim();
  }

  protected claim(): void {
    if (!this.token) {
      this.failure.set('invalid');
      return;
    }
    this.failure.set(null);
    this.leagueService
      .claimTournamentAccess(this.leagueSlug, this.tournamentSlug, this.token)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () =>
          this.router.navigate(
            [
              '/',
              LEAGUE_ZONE_PATH,
              this.leagueSlug,
              TOURNAMENTS_PATH,
              this.tournamentSlug,
            ],
            { replaceUrl: true },
          ),
        error: (err) => {
          this.failure.set(
            toApiError(err)?.code === INVALID_INVITE_CODE ? 'invalid' : 'error',
          );
        },
      });
  }
}
