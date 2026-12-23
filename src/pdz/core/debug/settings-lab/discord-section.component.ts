import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SettingsValue } from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SlideToggleComponent } from '@pdz/shared/inputs/slide-toggle/slide-toggle.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { LabSettingsStore } from './lab-settings.store';
import {
  EXTRA_CHANNELS,
  ExtraChannel,
  LabExtrasStore,
} from './lab-extras.store';
import { SettingRowComponent } from '@pdz/features/league-zone/tournament-settings/sections/setting-row.component';
import {
  SAMPLE_CHANNELS,
  SAMPLE_ROLES,
  SIGN_UP_CHANNEL,
  discordErrors,
} from './settings-lab.model';

type PostRow = {
  id: string;
  heading: string;
  help: string;
  channel: string;
  unsaved: boolean;
};

function isExtra(id: string): id is ExtraChannel {
  return EXTRA_CHANNELS.some((key) => key === id);
}

@Component({
  selector: 'pdz-discord-section',
  imports: [
    ButtonComponent,
    CardComponent,
    FormsModule,
    InputDirective,
    SectionComponent,
    SelectComponent,
    SelectOptionComponent,
    SettingRowComponent,
    SlideToggleComponent,
  ],
  templateUrl: './discord-section.component.html',
  styleUrl: './lab-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscordSectionComponent {
  readonly savedChannels = input<ReadonlyMap<string, string>>(new Map());
  readonly roundLive = input(false);
  readonly linkChange = output<boolean>();

  private readonly store = inject(LabSettingsStore);
  private readonly extras = inject(LabExtrasStore);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly channels = SAMPLE_CHANNELS;
  protected readonly roles = SAMPLE_ROLES;
  protected readonly value = this.store.draft;
  protected readonly errors = computed(() => discordErrors(this.value()));

  protected readonly signUpChannel = SIGN_UP_CHANNEL;
  protected readonly split = computed(() => this.store.poolCount() > 1);
  protected readonly separate = computed(
    () => this.split() && this.extras.value().poolChannels,
  );

  protected readonly posts = computed<PostRow[]>(() => {
    const pools = this.store.pools();
    const extras = this.extras.value();
    const rows = [
      {
        id: SIGN_UP_CHANNEL,
        heading: 'New Sign-Ups',
        help: 'Posts each time a coach signs up.',
        channel: this.value().discordSignUpChannelId,
      },
      ...(this.separate() ? pools : pools.slice(0, 1)).map((pool) => ({
        id: pool.id,
        heading: this.separate() ? `${pool.name} Picks` : 'Draft Picks',
        help: 'Posts every pick and pings whoever is up next.',
        channel: pool.channelId,
      })),
      {
        id: 'resultsChannelId',
        heading: 'Match Results',
        help: 'Posts each result once it is approved.',
        channel: extras.resultsChannelId,
      },
      ...(extras.teamTrades || extras.freeAgents
        ? [
            {
              id: 'tradesChannelId',
              heading: 'Trades',
              help: 'Posts each trade once it is approved.',
              channel: extras.tradesChannelId,
            },
          ]
        : []),
      {
        id: 'roundsChannelId',
        heading: 'Round Matches',
        help: 'Posts when a round starts, then reminds coaches before the deadline.',
        channel: extras.roundsChannelId,
      },
    ];
    return rows.map((row) => ({
      ...row,
      unsaved: row.channel !== (this.savedChannels().get(row.id) ?? ''),
    }));
  });

  protected set<K extends keyof SettingsValue>(
    key: K,
    value: SettingsValue[K],
  ): void {
    this.store.write(key, value);
  }

  protected setChannel(row: PostRow, choice: unknown): void {
    const channel = String(choice ?? '');
    if (row.id === SIGN_UP_CHANNEL) this.set('discordSignUpChannelId', channel);
    else if (isExtra(row.id)) this.extras.set(row.id, channel);
    else if (this.separate()) this.store.write('channelId', channel, row.id);
    else this.setEveryPool(channel);
  }

  protected setSeparate(separate: boolean): void {
    this.extras.set('poolChannels', separate);
    if (!separate) this.setEveryPool(this.store.pools()[0].channelId);
  }

  private setEveryPool(channel: string): void {
    for (const pool of this.store.pools())
      this.store.write('channelId', channel, pool.id);
  }

  protected roundBlocked(row: PostRow): string | null {
    if (!this.roundLive()) return 'No round has started yet.';
    return row.unsaved ? 'Save before posting.' : null;
  }

  protected async postRoundAgain(row: PostRow): Promise<void> {
    const name = this.channelName(row);
    const confirmed = await this.dialog.confirm('Post This Round Again?', {
      message: `This posts the current round's matches in ${name} and pings the coaches still to play.`,
      confirmLabel: 'Post Again',
    });
    if (confirmed)
      this.toast.success(`This round's matches posted in ${name}.`);
  }

  private channelName(row: PostRow): string {
    return `#${SAMPLE_CHANNELS.find(({ id }) => id === row.channel)?.name}`;
  }

  protected setRole(choice: unknown): void {
    this.set('discordCoachRoleId', String(choice ?? ''));
  }

  protected sendTest(row: PostRow): void {
    this.toast.success(`Test message sent to ${this.channelName(row)}.`);
  }

  protected async unlink(): Promise<void> {
    const confirmed = await this.dialog.confirm('Unlink This Server?', {
      message:
        'DraftZone stops posting and giving roles there. You will need to pick the channels and role again if you relink it.',
      confirmLabel: 'Unlink',
      confirmColor: 'danger',
    });
    if (confirmed) this.linkChange.emit(false);
  }
}
