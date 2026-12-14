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
import {
  LEAGUE_ZONE_PATH,
  ORGANIZER_INVITE_PATH,
  profileLink,
} from '@pdz/core/route-paths';
import { ApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { League } from '@pdz/features/league-zone/league.interface';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import { forkJoin } from 'rxjs';

type LoadState = 'loading' | 'ready' | 'forbidden' | 'error';

@Component({
  selector: 'pdz-league-organizers',
  templateUrl: './league-organizers.component.html',
  styleUrl: './league-organizers.component.scss',
  imports: [
    DatePipe,
    RouterLink,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    IconComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeagueOrganizersComponent implements OnInit {
  protected readonly profileLink = profileLink;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly leagueService = inject(LeagueZoneService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly leagueSlug =
    this.route.snapshot.paramMap.get('leagueSlug') ?? '';
  protected readonly leagueLink = ['/', LEAGUE_ZONE_PATH, this.leagueSlug];

  protected readonly state = signal<LoadState>('loading');
  protected readonly leagueName = signal<string | null>(null);
  protected readonly canEdit = signal(false);
  protected readonly organizers = signal<League.LeagueOrganizer[]>([]);
  protected readonly invites = signal<League.OrganizerInvite[]>([]);
  protected readonly busyId = signal<string | null>(null);
  protected readonly creatingInvite = signal(false);
  protected readonly createdLink = signal<{ id: string; url: string } | null>(
    null,
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    forkJoin({
      league: this.leagueService.getLeague(this.leagueSlug),
      organizers: this.leagueService.getLeagueOrganizers(this.leagueSlug),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ league, organizers }) => {
          this.leagueName.set(league.name);
          this.setState(organizers);
          this.state.set('ready');
        },
        error: (err) =>
          this.state.set(
            err instanceof ApiError && err.status === 403
              ? 'forbidden'
              : 'error',
          ),
      });
  }

  protected async remove(organizer: League.LeagueOrganizer): Promise<void> {
    const leaving = organizer.isYou;
    const confirmed = await this.dialogs.confirm(
      leaving ? 'Leave League' : 'Remove Organizer',
      {
        message: leaving
          ? `You'll no longer run ${this.leagueName() ?? 'this league'} or its tournaments.`
          : `${organizer.name} will no longer run this league or its tournaments.`,
        confirmLabel: leaving ? 'Leave' : 'Remove',
        confirmColor: 'danger',
      },
    );
    if (!confirmed) return;

    this.busyId.set(organizer.sub);
    this.leagueService
      .removeOrganizer(this.leagueSlug, organizer.sub)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if ('left' in result) {
            this.router.navigate(this.leagueLink);
            return;
          }
          this.applyResult(result);
        },
        error: (err) => this.fail(err, 'Could not remove that organizer.'),
      });
  }

  protected async makeOwner(organizer: League.LeagueOrganizer): Promise<void> {
    const league = this.leagueName() ?? 'this league';
    const confirmed = await this.dialogs.confirm(
      `Make ${organizer.name} the Owner?`,
      {
        message: `You stay an organizer. They get full control of ${league}, including deleting it.`,
        confirmLabel: 'Make Owner',
        confirmColor: 'danger',
        confirmPhrase: league,
      },
    );
    if (!confirmed) return;

    this.busyId.set(organizer.sub);
    this.leagueService
      .transferLeagueOwnership(this.leagueSlug, organizer.sub)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.createdLink.set(null);
          this.applyResult(result);
        },
        error: (err) => this.fail(err, 'Could not transfer ownership.'),
      });
  }

  protected createInvite(): void {
    this.creatingInvite.set(true);
    this.leagueService
      .createOrganizerInvite(this.leagueSlug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.creatingInvite.set(false);
          this.createdLink.set({
            id: result.created.id,
            url: this.inviteUrl(result.created.token),
          });
          this.applyResult(result);
        },
        error: (err) => {
          this.creatingInvite.set(false);
          this.toast.error(
            apiErrorMessage(err, 'Could not create an invite link.'),
          );
        },
      });
  }

  protected revokeInvite(invite: League.OrganizerInvite): void {
    this.busyId.set(invite.id);
    this.leagueService
      .revokeOrganizerInvite(this.leagueSlug, invite.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (this.createdLink()?.id === invite.id) this.createdLink.set(null);
          this.applyResult(result);
        },
        error: (err) => this.fail(err, 'Could not revoke that invite.'),
      });
  }

  protected async copyLink(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.toast.success('Invite link copied.');
    } catch {
      this.toast.error('Could not copy the link.');
    }
  }

  private inviteUrl(token: string): string {
    return `${window.location.origin}/${LEAGUE_ZONE_PATH}/${this.leagueSlug}/${ORGANIZER_INVITE_PATH}?token=${token}`;
  }

  private applyResult(result: League.LeagueOrganizers): void {
    this.setState(result);
    this.busyId.set(null);
  }

  private setState(result: League.LeagueOrganizers): void {
    this.organizers.set(result.organizers);
    this.invites.set(result.invites);
    this.canEdit.set(result.canEdit);
  }

  private fail(err: unknown, message: string): void {
    this.busyId.set(null);
    this.toast.error(apiErrorMessage(err, message));
  }
}
