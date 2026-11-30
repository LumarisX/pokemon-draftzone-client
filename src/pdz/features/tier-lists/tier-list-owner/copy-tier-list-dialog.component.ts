import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { TierListOwnerFieldComponent } from './tier-list-owner-field.component';
import { leagueOf, OwnerLeague, PERSONAL_OWNER } from './tier-list-owners.service';

export type CopyTierListData = {
  name: string;
  leagues: OwnerLeague[];
  owner?: string;
  submitLabel: string;
  failure: string;
  save: (name: string, league: string | undefined) => Observable<{ slug: string }>;
};

export type CopiedTierList = { slug: string; league: string | undefined };

@Component({
  selector: 'pdz-copy-tier-list-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, ButtonComponent, FieldComponent, InputDirective, TierListOwnerFieldComponent],
  template: `
    <form class="copy" (ngSubmit)="submit()">
      <label pdz-field label="Name" required>
        <input
          pdz-input
          name="name"
          maxlength="100"
          [ngModel]="name()"
          (ngModelChange)="name.set($event)"
        />
      </label>
      @if (data.leagues.length) {
        <pdz-tier-list-owner-field [leagues]="data.leagues" [(owner)]="owner" />
      }
      <div class="pdz-dialog-actions">
        <button pdz-button type="button" variant="outlined" color="neutral" (click)="ref.close()">
          Cancel
        </button>
        <button pdz-button type="submit" [loading]="saving()">{{ data.submitLabel }}</button>
      </div>
    </form>
  `,
  styleUrl: './copy-tier-list-dialog.component.scss',
})
export class CopyTierListDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<CopiedTierList>;
  protected readonly data = inject<CopyTierListData>(DIALOG_DATA);
  private readonly toasts = inject(ToastService);

  protected readonly name = signal(this.data.name);
  protected readonly owner = signal(this.data.owner ?? PERSONAL_OWNER);
  protected readonly saving = signal(false);

  protected submit(): void {
    const name = this.name().trim();
    if (this.saving()) return;
    if (!name) {
      this.toasts.error('Give the list a name.');
      return;
    }
    const league = leagueOf(this.owner());
    this.saving.set(true);
    this.data.save(name, league).subscribe({
      next: (created) => this.ref.close({ slug: created.slug, league }),
      error: (err) => {
        this.saving.set(false);
        this.toasts.error(apiErrorMessage(err, this.data.failure));
      },
    });
  }
}
