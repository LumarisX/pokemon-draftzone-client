import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { finalize } from 'rxjs';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { formatMilestoneTime } from '../tournament-milestones';
import { ApplicantsPanelComponent } from './applicants-panel.component';
import { SaveBarComponent } from '@pdz/shared/feedback/save-bar/save-bar.component';
import { PoolRostersComponent } from './pool-rosters.component';
import { SignUpActionsService } from './signup-actions.service';
import { TournamentSettingsStore } from './tournament-settings.store';

@Component({
  selector: 'pdz-signups-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ApplicantsPanelComponent,
    ButtonComponent,
    EmptyStateComponent,
    PageComponent,
    PageHeaderComponent,
    PoolRostersComponent,
    SaveBarComponent,
    SkeletonLayoutComponent,
  ],
  providers: [SignUpActionsService],
  templateUrl: './signups-page.component.html',
  styleUrl: './signups-page.component.scss',
})
export class SignupsPageComponent implements GuardsUnsavedChanges {
  protected readonly store = inject(TournamentSettingsStore);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  protected readonly refreshing = signal(false);

  protected readonly status = computed(() => {
    const saved = this.store.saved();
    if (saved.signUpAccess === 'closed') return 'Sign-ups are closed';
    const deadline = saved.signUpDeadline ? new Date(saved.signUpDeadline) : null;
    const how = saved.signUpAccess === 'invite' ? 'Invite link only' : 'Open';
    if (!deadline || Number.isNaN(deadline.getTime())) return how;
    return this.store.signUpsOpen()
      ? `${how} until ${formatMilestoneTime(deadline)}`
      : `Closed ${formatMilestoneTime(deadline)}`;
  });

  protected readonly counts = computed(() => {
    const entries = this.store.signUps();
    const waiting = entries.filter(
      (entry) => !entry.teamId && entry.status === 'pending',
    ).length;
    const accepted = entries.filter(
      (entry) => entry.status === 'approved' && !entry.departed,
    ).length;
    const waitlisted = entries.filter(
      (entry) => !entry.teamId && entry.status === 'waitlisted',
    ).length;
    const saved = this.store.saved();
    const cap = saved.maxTeamsEnabled ? ` of ${saved.maxTeams}` : '';
    return [
      waiting ? `${waiting} waiting` : '',
      accepted || cap ? `${accepted}${cap} accepted` : '',
      waitlisted ? `${waitlisted} waitlisted` : '',
    ].filter(Boolean);
  });

  protected async refresh(): Promise<void> {
    if (this.refreshing()) return;
    if (this.store.applicantsDirtyCount()) {
      const discard = await this.dialog.confirm('Discard unsaved decisions?', {
        message: 'Refreshing reloads the applicants from the server.',
        confirmLabel: 'Discard and Refresh',
        confirmColor: 'danger',
      });
      if (!discard) return;
    }
    this.refreshing.set(true);
    this.store
      .reloadRoster()
      .pipe(finalize(() => this.refreshing.set(false)))
      .subscribe({
        error: (err) =>
          this.toast.error(apiErrorMessage(err, 'Could not refresh the applicants.')),
      });
  }

  protected save(): void {
    this.store.saveApplicants().subscribe({ error: () => undefined });
  }

  protected revert(): void {
    this.store.revertApplicants();
  }

  async canDeactivate(): Promise<boolean> {
    if (!this.store.applicantsDirtyCount()) return true;
    const leave = await this.dialog.confirm('Leave without saving?', {
      message: 'Your decisions on these applicants will be lost.',
      confirmLabel: 'Discard Changes',
      confirmColor: 'danger',
    });
    if (leave) this.store.revertApplicants();
    return leave;
  }
}
