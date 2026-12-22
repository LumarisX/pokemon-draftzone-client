import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { AuthService } from '@pdz/core/services/auth0.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import {
  StartTournamentData,
  StartTournamentDialogComponent,
} from '../start-tournament-dialog/start-tournament-dialog.component';
import { plannerLinkForList } from '../tier-list-links';
import { TierListCopyService } from '../tier-list-owner/tier-list-copy.service';
import { TierListSaveButtonComponent } from '../tier-list-save/tier-list-save-button.component';
import { canEditTierList } from '../tier-list.model';
import { TierListService, TierListSummary } from '../tier-list.service';

@Component({
  selector: 'pdz-tier-list-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    TierListSaveButtonComponent,
  ],
  templateUrl: './tier-list-actions.component.html',
  styleUrl: './tier-list-actions.component.scss',
})
export class TierListActionsComponent {
  private readonly tierLists = inject(TierListService);
  private readonly copier = inject(TierListCopyService);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly list = input.required<TierListSummary>();
  readonly removed = output<void>();

  protected readonly path = TIER_LIST_PATH;
  protected readonly busy = signal(false);
  protected readonly signedIn = toSignal(inject(AuthService).isAuthenticated$, {
    initialValue: false,
  });
  protected readonly canEdit = computed(() => canEditTierList(this.list().access));
  protected readonly planner = computed(() =>
    plannerLinkForList(this.list().slug),
  );

  protected async copy(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const copied = await this.copier.copy(this.list());
    this.busy.set(false);
    if (copied) void this.router.navigate(['/', TIER_LIST_PATH, copied.slug, 'edit']);
  }

  protected startTournament(): void {
    const { slug, name } = this.list();
    this.dialogs.open<StartTournamentDialogComponent, void, StartTournamentData>(
      StartTournamentDialogComponent,
      {
        heading: 'Start a Tournament',
        subheading: 'Pick the league to host it in.',
        size: 'sm',
        data: { slug, name },
      },
    );
  }

  protected async remove(): Promise<void> {
    if (this.busy()) return;
    const { slug, name } = this.list();
    const confirmed = await this.dialogs.confirm(`Delete ${name}?`, {
      message:
        "This can't be undone. Tournaments using it keep the version they have.",
      confirmLabel: 'Delete',
      confirmColor: 'danger',
    });
    if (!confirmed) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.tierLists.remove(slug));
      this.removed.emit();
    } catch (err) {
      this.toasts.error(apiErrorMessage(err, 'Could not delete that tier list.'));
    } finally {
      this.busy.set(false);
    }
  }
}
