import { DatePipe } from '@angular/common';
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
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';

@Component({
  selector: 'pdz-organizer-invite',
  templateUrl: './organizer-invite.component.html',
  styleUrl: './organizer-invite.component.scss',
  imports: [
    DatePipe,
    RouterLink,
    ButtonComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrganizerInviteComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly leagueService = inject(LeagueZoneService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly leagueSlug =
    this.route.snapshot.paramMap.get('leagueSlug') ?? '';
  private readonly token = this.route.snapshot.queryParamMap.get('token');

  protected readonly loading = signal(true);
  protected readonly preview = signal<League.OrganizerInvitePreview | null>(
    null,
  );
  protected readonly accepting = signal(false);

  protected readonly leagueLink = ['/', LEAGUE_ZONE_PATH, this.leagueSlug];

  ngOnInit(): void {
    if (!this.token) {
      this.loading.set(false);
      return;
    }

    this.leagueService
      .previewOrganizerInvite(this.leagueSlug, this.token)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (preview) => {
          this.preview.set(preview);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  protected accept(): void {
    if (!this.token) return;
    this.accepting.set(true);
    this.leagueService
      .acceptOrganizerInvite(this.leagueSlug, this.token)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.router.navigate(this.leagueLink);
        },
        error: (err) => {
          this.accepting.set(false);
          this.toast.error(
            apiErrorMessage(err, 'Could not accept this invite.'),
          );
        },
      });
  }
}
