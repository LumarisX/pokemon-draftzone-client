import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SettingRowComponent } from '@pdz/features/league-zone/tournament-settings/sections/setting-row.component';

@Component({
  selector: 'pdz-invite-link-row',
  imports: [ButtonComponent, InputDirective, SettingRowComponent],
  template: `
    <pdz-setting-row
      heading="Invite Link"
      [help]="
        viewing()
          ? 'Lets people see the tournament and sign up.'
          : 'Only people with this link can sign up.'
      "
    >
      <input
        pdz-input
        size="sm"
        class="link"
        type="text"
        readonly
        aria-label="Invite link"
        [value]="url()"
      />
      <button
        pdz-button
        type="button"
        size="sm"
        variant="outlined"
        icon="content_copy"
        (click)="copy()"
      >
        Copy
      </button>
      <button
        pdz-button
        type="button"
        size="sm"
        variant="ghost"
        color="neutral"
        (click)="replace()"
      >
        New Link
      </button>
    </pdz-setting-row>
  `,
  styles: `
    .link {
      width: 16rem;
      max-width: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteLinkRowComponent {
  readonly viewing = input(false);

  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  private readonly token = signal(1);
  protected readonly url = computed(
    () =>
      `${window.location.origin}/leagues/sample/tournaments/sample/${
        this.viewing() ? 'access?token' : 'sign-up?invite'
      }=sample-${this.token()}`,
  );

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.url());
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
    if (confirmed) this.token.update((token) => token + 1);
  }
}
