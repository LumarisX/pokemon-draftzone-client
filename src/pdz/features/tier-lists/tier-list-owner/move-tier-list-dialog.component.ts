import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { TeamLogoComponent } from '@pdz/shared/images/team-logo/team-logo.component';
import { TierListService } from '../tier-list.service';
import { OwnerLeague } from './tier-list-owners.service';

export type MoveTierListData = { slug: string; leagues: OwnerLeague[] };

@Component({
  selector: 'pdz-move-tier-list-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TeamLogoComponent],
  template: `
    <p class="move__intro">Its organizers can all edit it, and it can't move back to you.</p>
    <ul class="move__list">
      @for (league of data.leagues; track league.leagueSlug) {
        <li>
          <button
            class="move__league"
            type="button"
            [disabled]="!!moving()"
            [attr.aria-busy]="moving() === league.leagueSlug"
            (click)="move(league)"
          >
            <pdz-team-logo size="sm" decorative [src]="league.logo" [name]="league.name" />
            <span class="move__name">{{ league.name }}</span>
          </button>
        </li>
      }
    </ul>
  `,
  styleUrl: './move-tier-list-dialog.component.scss',
})
export class MoveTierListDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<string>;
  protected readonly data = inject<MoveTierListData>(DIALOG_DATA);
  private readonly tierLists = inject(TierListService);
  private readonly toasts = inject(ToastService);

  protected readonly moving = signal<string | null>(null);

  protected move(league: OwnerLeague): void {
    if (this.moving()) return;
    this.moving.set(league.leagueSlug);
    this.tierLists.move(this.data.slug, league.leagueSlug).subscribe({
      next: () => this.ref.close(league.leagueSlug),
      error: (err) => {
        this.moving.set(null);
        this.toasts.error(apiErrorMessage(err, `Could not move it to ${league.name}.`));
      },
    });
  }
}
