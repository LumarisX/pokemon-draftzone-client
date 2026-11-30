import { Clipboard } from '@angular/cdk/clipboard';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TIER_LIST_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { ChoiceCardComponent } from '@pdz/shared/inputs/choice-cards/choice-card.component';
import { ChoiceCardsComponent } from '@pdz/shared/inputs/choice-cards/choice-cards.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { FieldHintDirective } from '@pdz/shared/inputs/field/field-message.directive';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { TierListVisibility } from '../tier-list.model';
import { TierListService } from '../tier-list.service';

export type ShareDialogData = {
  slug: string;
  visibility: TierListVisibility;
  authorName: string | null;
  leagueName: string | null;
};

export type ShareDialogResult = {
  visibility: TierListVisibility;
  authorName: string | null;
};

@Component({
  selector: 'pdz-tier-list-share',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ButtonComponent,
    ChoiceCardComponent,
    ChoiceCardsComponent,
    FieldComponent,
    FieldHintDirective,
    InputDirective,
  ],
  templateUrl: './tier-list-share.component.html',
  styleUrl: './tier-list-share.component.scss',
})
export class TierListShareComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<ShareDialogResult>;
  protected readonly data = inject<ShareDialogData>(DIALOG_DATA);
  private readonly tierLists = inject(TierListService);
  private readonly toasts = inject(ToastService);
  private readonly clipboard = inject(Clipboard);

  protected readonly visibility = signal<TierListVisibility>(this.data.visibility);
  protected readonly authorName = signal(this.data.authorName ?? '');
  protected readonly savedVisibility = signal<TierListVisibility>(this.data.visibility);
  protected readonly savedAuthor = signal(this.data.authorName ?? '');
  protected readonly saving = signal(false);

  protected readonly listLink = `${location.origin}/${TIER_LIST_PATH}/${this.data.slug}`;

  protected readonly asksForAuthor = computed(
    () => !this.data.leagueName && this.visibility() !== 'private',
  );
  protected readonly needsAuthor = computed(
    () => this.asksForAuthor() && !this.authorName().trim(),
  );
  protected readonly dirty = computed(
    () =>
      this.visibility() !== this.savedVisibility() ||
      (!this.data.leagueName && this.authorName().trim() !== this.savedAuthor()),
  );

  protected saveVisibility(): void {
    if (this.needsAuthor() || this.saving()) return;
    this.saving.set(true);
    const authorName = this.data.leagueName ? '' : this.authorName().trim();
    this.tierLists
      .updateSettings(
        {
          visibility: this.visibility(),
          ...(authorName && authorName !== this.savedAuthor() && { authorName }),
        },
        this.data.slug,
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.ref.close({
            visibility: this.visibility(),
            authorName: this.data.leagueName ?? (authorName || this.savedAuthor() || null),
          });
        },
        error: (err) => {
          this.saving.set(false);
          this.toasts.error(apiErrorMessage(err, 'Could not save who can see it.'));
        },
      });
  }

  protected copyLink(): void {
    this.clipboard.copy(this.listLink);
    this.toasts.success('Link copied.');
  }
}
