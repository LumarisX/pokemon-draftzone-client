import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { DiscordConnectionService } from '@pdz/features/account/discord-connection.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { LeagueManageService } from '@pdz/features/league-zone/league-manage/league-manage.service';
import { DiscordTargetSelectComponent } from '../discord-target-select.component';
import { SettingsValue } from '../settings-schema';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { SettingRowComponent } from './setting-row.component';

const SIGN_UPS = 'sign-ups';

type PostRow = {
  id: string;
  poolSlug: string | null;
  heading: string;
  help: string;
  channel: string;
  unsaved: boolean;
};

@Component({
  selector: 'pdz-discord-settings',
  imports: [
    ButtonComponent,
    CardComponent,
    DiscordTargetSelectComponent,
    FormsModule,
    InputDirective,
    SectionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './discord-settings.component.html',
  styleUrl: './settings-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscordSettingsComponent {
  protected readonly store = inject(TournamentSettingsStore);
  private readonly manage = inject(LeagueManageService);
  private readonly discord = inject(DiscordConnectionService);
  private readonly router = inject(Router);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly value = this.store.draft;
  protected readonly server = this.store.discordLink;
  protected readonly inviteError = computed(() =>
    this.store.errorFor('general.discord'),
  );
  protected readonly split = computed(() => !this.store.collapsed());
  protected readonly separate = this.store.separateChannels;
  protected readonly signUpRow = SIGN_UPS;
  protected readonly busy = signal(false);
  protected readonly testing = signal<string | null>(null);

  protected readonly posts = computed<PostRow[]>(() => {
    const signUps = this.value().discordSignUpChannelId;
    const pools = this.store.pools();
    return [
      {
        id: SIGN_UPS,
        poolSlug: null,
        heading: 'New Sign-Ups',
        help: 'Posts each time a coach signs up.',
        channel: signUps,
        unsaved: signUps !== this.store.saved().discordSignUpChannelId,
      },
      ...(this.separate() ? pools : pools.slice(0, 1)).map((pool) => ({
        id: pool.id,
        poolSlug: pool.slug,
        heading: this.separate() ? `${pool.name} Picks` : 'Draft Picks',
        help: 'Posts every pick and pings whoever is up next.',
        channel: pool.channelId,
        unsaved: pool.channelId !== this.store.savedPoolChannel(pool.id),
      })),
    ];
  });

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected setChannel(row: PostRow, channel: string): void {
    if (row.poolSlug === null) this.set('discordSignUpChannelId', channel);
    else if (this.separate()) this.store.setOwn(row.id, 'channelId', channel);
    else this.store.setShared('channelId', channel);
  }

  protected sendTest(row: PostRow): void {
    this.testing.set(row.id);
    const request =
      row.poolSlug === null
        ? this.manage.sendSignUpTestMessage()
        : this.manage.sendTestMessage(row.poolSlug);
    request.subscribe({
      next: ({ delivered }) => {
        this.testing.set(null);
        if (delivered) this.toast.success('Test message sent.');
        else this.toast.error('The bot could not post in that channel.');
      },
      error: (err) => {
        this.testing.set(null);
        this.toast.error(
          apiErrorMessage(err, 'Could not send a test message.'),
        );
      },
    });
  }

  protected async link(): Promise<void> {
    if (this.store.settingsDirtyCount()) {
      const leave = await this.dialog.confirm('Leave without saving?', {
        message: 'Your changes to these settings will be lost.',
        confirmLabel: 'Discard Changes',
        confirmColor: 'danger',
      });
      if (!leave) return;
      this.store.revertSettings();
    }

    const here = this.router.parseUrl(this.router.url);
    here.fragment = 'discord';
    const returnTo = this.router.serializeUrl(here);

    this.busy.set(true);
    this.manage.startDiscordServerLink().subscribe({
      next: ({ url }) => this.discord.goToServerLink(url, returnTo),
      error: (err) => {
        this.busy.set(false);
        this.toast.error(
          apiErrorMessage(err, 'Could not start linking a Discord server.'),
        );
      },
    });
  }

  protected async unlink(): Promise<void> {
    const confirmed = await this.dialog.confirm('Unlink This Server?', {
      message:
        'DraftZone stops posting and giving roles there. You will need to pick the channels and role again if you relink it.',
      confirmLabel: 'Unlink',
      confirmColor: 'danger',
    });
    if (!confirmed) return;

    this.busy.set(true);
    this.store.unlinkDiscord().subscribe({
      next: () => this.busy.set(false),
      error: (err) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(err, 'Could not unlink the server.'));
      },
    });
  }
}
