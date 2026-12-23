import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import {
  SETTINGS_LOCKS,
  SettingsLockId,
  draftNotStarted,
} from '../settings-schema';
import { TournamentSettingsStore } from '../tournament-settings.store';

@Component({
  selector: 'pdz-lock-button',
  imports: [ButtonComponent, IconComponent],
  template: `
    @if (store.isLocked(lock())) {
      <button
        pdz-button
        type="button"
        size="sm"
        variant="outlined"
        color="neutral"
        icon="lock"
        [attr.aria-label]="spec().label"
        (click)="unlock()"
      >
        Unlock
      </button>
    } @else {
      <pdz-icon class="open" name="lock_open" [size]="16" aria-hidden="true" />
      Unlocked until you save
    }
  `,
  styles: `
    @use 'pdz-theming' as pdz;

    :host {
      display: inline-flex;
      align-items: center;
      gap: pdz.space(2xs);
      color: pdz.color(on-surface-muted);
      @include pdz.text(meta);
    }

    .open {
      color: pdz.color(warning);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LockButtonComponent {
  readonly lock = input.required<SettingsLockId>();

  protected readonly store = inject(TournamentSettingsStore);
  private readonly dialog = inject(DialogService);

  protected readonly spec = computed(() => SETTINGS_LOCKS[this.lock()]);

  private readonly alreadyDone = computed(() => {
    if (this.lock() === 'standings') {
      const played = this.store.artifacts().schedule.playedCount;
      if (!played) return '';
      return played === 1
        ? '1 result is already in the standings. '
        : `${played} results are already in the standings. `;
    }
    const drafted = this.store
      .pools()
      .filter((pool) => !draftNotStarted(pool.status))
      .reduce((sum, pool) => sum + pool.teams.length, 0);
    if (!drafted) return '';
    return drafted === 1
      ? '1 team has already drafted under these rules. '
      : `${drafted} teams have already drafted under these rules. `;
  });

  protected async unlock(): Promise<void> {
    const { unlockTitle, unlockMessage } = this.spec();
    const confirmed = await this.dialog.confirm(unlockTitle, {
      message: `${this.alreadyDone()}${unlockMessage}`,
      confirmLabel: 'Unlock',
      confirmColor: 'danger',
    });
    if (confirmed) this.store.unlock(this.lock());
  }
}
