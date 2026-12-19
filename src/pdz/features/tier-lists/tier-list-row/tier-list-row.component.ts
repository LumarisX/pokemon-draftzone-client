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
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { ChipComponent } from '@pdz/shared/data/chip/chip.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SpriteComponent } from '@pdz/shared/images/sprite/sprite.component';
import { MenuItemComponent } from '@pdz/shared/menu/menu-item.component';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { TooltipDirective } from '@pdz/shared/tooltip/tooltip.directive';
import {
  StartTournamentData,
  StartTournamentDialogComponent,
} from '../start-tournament-dialog/start-tournament-dialog.component';
import { TierListCopyService } from '../tier-list-owner/tier-list-copy.service';
import { TierListSaveButtonComponent } from '../tier-list-save/tier-list-save-button.component';
import { canEditTierList } from '../tier-list.model';
import { TierListService, TierListSummary } from '../tier-list.service';

const SEPARATOR = ' · ';

const VISIBILITY = {
  private: { label: 'Private', icon: 'lock' },
  unlisted: { label: 'Unlisted', icon: 'link' },
  public: { label: 'Public', icon: 'public' },
} as const;

@Component({
  selector: 'pdz-tier-list-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CardComponent,
    ChipComponent,
    IconComponent,
    MenuComponent,
    MenuItemComponent,
    MenuTriggerDirective,
    SpriteComponent,
    TierListSaveButtonComponent,
    TooltipDirective,
  ],
  templateUrl: './tier-list-row.component.html',
  styleUrl: './tier-list-row.component.scss',
})
export class TierListRowComponent {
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

  protected readonly link = computed(() => ['/', TIER_LIST_PATH, this.list().slug]);
  protected readonly canEdit = computed(() => canEditTierList(this.list().access));
  protected readonly visibility = computed(() => VISIBILITY[this.list().visibility]);
  protected readonly facts = computed(() => {
    const { format, ruleset, access, authorName } = this.list();
    return [
      format,
      ruleset,
      access !== 'manage' && authorName ? `by ${authorName}` : null,
    ]
      .filter((fact) => !!fact)
      .join(SEPARATOR);
  });

  protected open(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button, pdz-menu')) return;
    void this.router.navigate(this.link());
  }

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
