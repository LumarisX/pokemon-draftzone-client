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
import {
  DiscordPostChannel,
  LeagueManageService,
} from '@pdz/features/league-zone/league-manage/league-manage.service';
import { DiscordTargetSelectComponent } from '../discord-target-select.component';
import { SettingsValue } from '../settings-schema';
import { TournamentSettingsStore } from '../tournament-settings.store';
import { SettingRowComponent } from './setting-row.component';

type ChannelSetting = {
  key: ChannelKey;
  channel: DiscordPostChannel;
  heading: string;
  help: string;
};

type ChannelKey =
  | 'discordSignUpChannelId'
  | 'discordResultsChannelId'
  | 'discordTradesChannelId'
  | 'discordRoundsChannelId';

const SIGN_UPS: ChannelSetting = {
  key: 'discordSignUpChannelId',
  channel: 'signUpChannelId',
  heading: 'New Sign-Ups',
  help: 'Posts each time a coach signs up.',
};

const ROUNDS: ChannelSetting = {
  key: 'discordRoundsChannelId',
  channel: 'roundsChannelId',
  heading: 'Round Matches',
  help: 'Posts when a round starts, then reminds coaches before the deadline.',
};

const SEASON: readonly ChannelSetting[] = [
  {
    key: 'discordResultsChannelId',
    channel: 'resultsChannelId',
    heading: 'Match Results',
    help: 'Posts each result once it is approved.',
  },
  {
    key: 'discordTradesChannelId',
    channel: 'tradesChannelId',
    heading: 'Trades',
    help: 'Posts each trade once it is approved.',
  },
  ROUNDS,
];

type PostRow = {
  id: string;
  setting: ChannelSetting | null;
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
  protected readonly signUpRow = SIGN_UPS.key;
  protected readonly roundsRow = ROUNDS.key;
  protected readonly posting = signal(false);
  protected readonly busy = signal(false);
  protected readonly testing = signal<string | null>(null);

  protected readonly posts = computed<PostRow[]>(() => {
    const value = this.value();
    const saved = this.store.saved();
    const pools = this.store.pools();
    const row = (setting: ChannelSetting): PostRow => ({
      id: setting.key,
      setting,
      poolSlug: null,
      heading: setting.heading,
      help: setting.help,
      channel: value[setting.key],
      unsaved: value[setting.key] !== saved[setting.key],
    });
    return [
      row(SIGN_UPS),
      ...(this.separate() ? pools : pools.slice(0, 1)).map((pool) => ({
        id: pool.id,
        setting: null,
        poolSlug: pool.slug,
        heading: this.separate() ? `${pool.name} Picks` : 'Draft Picks',
        help: 'Posts every pick and pings whoever is up next.',
        channel: pool.channelId,
        unsaved: pool.channelId !== this.store.savedPoolChannel(pool.id),
      })),
      ...SEASON.map(row),
    ];
  });

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected setChannel(row: PostRow, channel: string): void {
    if (row.setting) this.set(row.setting.key, channel);
    else if (this.separate()) this.store.setOwn(row.id, 'channelId', channel);
    else this.store.setShared('channelId', channel);
  }

  protected sendTest(row: PostRow): void {
    this.testing.set(row.id);
    const request = row.setting
      ? this.manage.sendDiscordTestMessage(row.setting.channel)
      : this.manage.sendTestMessage(row.poolSlug!);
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

  protected roundBlocked(row: PostRow): string | null {
    if (this.store.readOnly()) return 'This tournament is completed.';
    if (!this.store.roundLive()) return 'No round has started yet.';
    return row.unsaved ? 'Save before posting.' : null;
  }

  protected async postRoundAgain(): Promise<void> {
    const confirmed = await this.dialog.confirm('Post This Round Again?', {
      message:
        "This posts the live round's matches and pings the coaches still to play.",
      confirmLabel: 'Post Again',
    });
    if (!confirmed) return;

    this.posting.set(true);
    this.manage.postRoundAgain().subscribe({
      next: ({ delivered }) => {
        this.posting.set(false);
        if (delivered) this.toast.success('Round matches posted.');
        else this.toast.error('The bot could not post in that channel.');
      },
      error: (err) => {
        this.posting.set(false);
        this.toast.error(
          apiErrorMessage(err, 'Could not post the round matches.'),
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
