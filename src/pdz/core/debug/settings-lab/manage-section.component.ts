import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { SettingRowComponent } from '@pdz/features/league-zone/tournament-settings/sections/setting-row.component';

@Component({
  selector: 'pdz-manage-section',
  imports: [
    ButtonComponent,
    CardComponent,
    SectionComponent,
    SettingRowComponent,
  ],
  template: `
    <pdz-section heading="Manage">
      <pdz-card padding="lg">
        <pdz-setting-row
          heading="Organizers"
          help="Organizers run every tournament in the league."
        >
          <button
            pdz-button
            type="button"
            size="sm"
            variant="outlined"
            color="neutral"
            (click)="visit('Organizers')"
          >
            Manage Organizers
          </button>
        </pdz-setting-row>
        <pdz-setting-row
          heading="Finish the Season"
          help="Locks the results and adds the top three to the Hall of Fame."
        >
          <button
            pdz-button
            type="button"
            size="sm"
            variant="outlined"
            color="neutral"
            (click)="visit('Final Results')"
          >
            Review Final Results
          </button>
        </pdz-setting-row>
        <pdz-setting-row
          heading="Delete Tournament"
          help="Deletes its sign-ups, pools and settings for good."
        >
          <button
            pdz-button
            type="button"
            size="sm"
            variant="outlined"
            color="danger"
            [disabledReason]="
              draftStarted() ? 'Not after a pool starts drafting.' : null
            "
            (click)="remove()"
          >
            Delete
          </button>
        </pdz-setting-row>
      </pdz-card>
    </pdz-section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ManageSectionComponent {
  readonly name = input.required<string>();
  readonly draftStarted = input(false);

  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected visit(page: string): void {
    this.toast.info(`The real page opens ${page} here.`);
  }

  protected async remove(): Promise<void> {
    const confirmed = await this.dialog.confirm(`Delete ${this.name()}?`, {
      message: 'Its sign-ups, pools and settings are deleted for good.',
      confirmLabel: 'Delete Tournament',
      confirmColor: 'danger',
      confirmPhrase: this.name(),
    });
    if (confirmed) this.toast.info('This is a mockup, so nothing was deleted.');
  }
}
