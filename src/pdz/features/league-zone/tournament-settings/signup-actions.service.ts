import { Injectable, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import {
  CoachEditDialogComponent,
  CoachEditDialogData,
  CoachEditDialogResult,
} from '../dialogs/coach-edit-dialog/coach-edit-dialog.component';
import {
  ReplaceCoachDialogComponent,
  ReplaceCoachDialogData,
  ReplaceCoachDialogResult,
} from '../dialogs/replace-coach-dialog/replace-coach-dialog.component';
import { LeagueManageService } from '../league-manage/league-manage.service';
import { LeagueZoneService } from '../league-zone.service';
import { SignUpValue } from './settings-schema';
import { TournamentSettingsStore } from './tournament-settings.store';

@Injectable()
export class SignUpActionsService {
  private readonly store = inject(TournamentSettingsStore);
  private readonly league = inject(LeagueZoneService);
  private readonly manage = inject(LeagueManageService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly busyId = signal<string | null>(null);

  async editCoach(entry: SignUpValue): Promise<void> {
    const coachId = entry.id;
    if (!coachId) return;
    const result = await this.dialogs.open<
      CoachEditDialogComponent,
      CoachEditDialogResult,
      CoachEditDialogData
    >(CoachEditDialogComponent, {
      heading: 'Edit Coach Info',
      data: {
        name: entry.coach,
        gameName: entry.showdownName,
        timezone: entry.timezone,
      },
    }).closed;
    if (!result) return;

    const changes = {
      name: result.name,
      gameName: result.gameName,
      timezone: result.timezone,
    };
    this.busyId.set(entry.applicationId);
    this.manage
      .updateCoachDetails(coachId, changes)
      .pipe(finalize(() => this.busyId.set(null)))
      .subscribe({
        next: ({ name }) =>
          this.store.patchSignUp(entry.applicationId, { ...changes, name }),
        error: (err) =>
          this.toast.error(apiErrorMessage(err, 'Could not save those details.')),
      });
  }

  async replaceCoach(entry: SignUpValue): Promise<void> {
    const teamSlug = entry.teamSlug;
    if (!teamSlug) return;
    const candidates = this.store
      .signUps()
      .filter((candidate) => !candidate.teamId && candidate.status === 'waitlisted');
    const result = await this.dialogs.open<
      ReplaceCoachDialogComponent,
      ReplaceCoachDialogResult,
      ReplaceCoachDialogData
    >(ReplaceCoachDialogComponent, {
      heading: `Replace ${entry.coach}`,
      data: { teamName: entry.teamName, candidates },
    }).closed;
    if (!result) return;

    this.busyId.set(entry.applicationId);
    this.league
      .replaceCoach(teamSlug, {
        applicationId: result.applicationId,
        teamName: result.teamName,
        reason: result.reason,
      })
      .pipe(finalize(() => this.busyId.set(null)))
      .subscribe({
        next: () => this.store.refreshRoster(),
        error: (err) =>
          this.toast.error(apiErrorMessage(err, 'Could not replace that coach.')),
      });
  }

  async remove(entry: SignUpValue): Promise<void> {
    const coachId = entry.id;
    if (!coachId) return;
    const confirmed = await this.dialogs.confirm(`Remove ${entry.teamName}?`, {
      message:
        'This deletes the coach and their team for good. Teams that have played a match cannot be removed.',
      confirmLabel: 'Remove',
      confirmColor: 'danger',
    });
    if (!confirmed) return;

    this.busyId.set(entry.applicationId);
    this.league
      .removeParticipant(coachId)
      .pipe(finalize(() => this.busyId.set(null)))
      .subscribe({
        next: () => this.store.dropSignUp(entry.applicationId),
        error: (err) =>
          this.toast.error(
            apiErrorMessage(err, 'Could not remove that participant.'),
          ),
      });
  }
}
