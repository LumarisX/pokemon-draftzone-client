import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { LEAGUE_ZONE_PATH } from '@pdz/core/route-paths';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { LeagueZoneService } from '@pdz/features/league-zone/league-zone.service';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { SettingRowComponent } from './setting-row.component';

@Component({
  selector: 'pdz-tournament-invite-row',
  imports: [ButtonComponent, InputDirective, SettingRowComponent],
  template: `
    <pdz-setting-row
      heading="Invite Link"
      [alwaysOpen]="viewing()"
      [help]="
        viewing()
          ? 'Lets people see the tournament and sign up.'
          : 'Only people with this link can sign up.'
      "
    >
      @if (url(); as link) {
        <input
          pdz-input
          size="sm"
          class="link"
          type="text"
          readonly
          aria-label="Invite link"
          [value]="link"
        />
        <button
          pdz-button
          type="button"
          size="sm"
          variant="outlined"
          icon="content_copy"
          (click)="copy(link)"
        >
          Copy
        </button>
        <button
          pdz-button
          type="button"
          size="sm"
          variant="ghost"
          color="neutral"
          [loading]="replacing()"
          (click)="replace()"
        >
          New Link
        </button>
      } @else {
        <span class="none">Save to get your link.</span>
      }
    </pdz-setting-row>
  `,
  styles: `
    @use 'pdz-theming' as pdz;

    .link {
      width: 16rem;
      max-width: 100%;
    }

    .none {
      color: pdz.color(on-surface-muted);
      @include pdz.text(body-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentInviteRowComponent {
  readonly viewing = input(false);

  private readonly store = inject(TournamentSettingsStore);
  private readonly league = inject(LeagueZoneService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly replacing = signal(false);
  protected readonly url = computed(() => {
    const token = this.store.signUpToken();
    if (!token) return null;
    const base = `${window.location.origin}/${LEAGUE_ZONE_PATH}/${this.league.leagueSlug()}/tournaments/${this.league.tournamentSlug()}`;
    return this.viewing()
      ? `${base}/access?token=${token}`
      : `${base}/sign-up?invite=${token}`;
  });

  protected async copy(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.toast.success('Invite link copied.');
    } catch {
      this.toast.error('Could not copy the link.');
    }
  }

  protected async replace(): Promise<void> {
    const confirmed = await this.dialog.confirm('Make a New Link?', {
      message: 'Every link you already sent stops working right away.',
      confirmLabel: 'Make New Link',
      confirmColor: 'danger',
    });
    if (!confirmed) return;
    this.replacing.set(true);
    this.league.rotateSignUpToken().subscribe({
      next: ({ signUpToken }) => {
        this.replacing.set(false);
        this.store.setSignUpToken(signUpToken);
      },
      error: (err) => {
        this.replacing.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not make a new link.'));
      },
    });
  }
}
