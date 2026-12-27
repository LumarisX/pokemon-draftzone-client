import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GuardsUnsavedChanges } from '@pdz/core/guards/unsaved-changes/unsaved-changes.guard';
import { toApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { SaveBarComponent } from '@pdz/shared/feedback/save-bar/save-bar.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { SectionComponent } from '@pdz/shared/layout/section/section.component';
import { AdminNavComponent } from '../admin-nav.component';
import {
  AdminSettings,
  AdminSettingsService,
  ChannelSetting,
  SiteSettings,
} from './admin-settings.service';

const CHANNEL_ID = /^\d{17,20}$/;
const CHANNEL_LINK = /discord(?:app)?\.com\/channels\/\d+\/(\d{17,20})/;
const MAX_ACTIVE_LIMIT = 100;

const CHANNELS: { key: ChannelSetting; label: string; placeholder: string }[] =
  [
    {
      key: 'errorChannelId',
      label: 'Errors and Reports',
      placeholder: 'Channel link or ID',
    },
    {
      key: 'summaryChannelId',
      label: 'Weekly Summary',
      placeholder: 'Same as Errors and Reports',
    },
    {
      key: 'leagueAdChannelId',
      label: 'League Ad Reviews',
      placeholder: 'Channel link or ID',
    },
  ];

export function channelIdFrom(text: string): string {
  return CHANNEL_LINK.exec(text)?.[1] ?? text.trim();
}

@Component({
  selector: 'pdz-admin-settings',
  imports: [
    AdminNavComponent,
    ButtonComponent,
    CardComponent,
    EmptyStateComponent,
    FieldComponent,
    FormsModule,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    SaveBarComponent,
    SectionComponent,
    SegmentedComponent,
    SegmentedOptionComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './admin-settings.component.html',
  styleUrl: './admin-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSettingsComponent implements GuardsUnsavedChanges {
  private readonly service = inject(AdminSettingsService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  protected readonly maxActiveLimit = MAX_ACTIVE_LIMIT;
  protected readonly saved = signal<AdminSettings | null>(null);
  protected readonly draft = signal<SiteSettings | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly refused = signal<{ field: string; reason: string } | null>(
    null,
  );
  protected readonly testing = signal<ChannelSetting | null>(null);

  protected readonly changes = computed<Partial<SiteSettings>>(() => {
    const saved = this.saved()?.settings;
    const draft = this.draft();
    if (!saved || !draft) return {};
    return Object.fromEntries(
      Object.entries(draft).filter(
        ([key, value]) => value !== saved[key as keyof SiteSettings],
      ),
    );
  });
  protected readonly changeCount = computed(
    () => Object.keys(this.changes()).length,
  );

  protected readonly channels = computed(() => {
    const saved = this.saved();
    const draft = this.draft();
    if (!saved || !draft) return [];
    return CHANNELS.map((channel) => {
      const { key } = channel;
      const value = draft[key];
      const changed = key in this.changes();
      const access = changed ? null : saved.channels[key];
      return {
        ...channel,
        value,
        changed,
        error: this.channelError(key, value) ?? access?.problem ?? null,
        hint: access?.name ? `#${access.name} in ${access.server}` : undefined,
      };
    });
  });

  protected readonly limitError = computed(() => {
    const limit = this.draft()?.maxActiveTournaments;
    return limit !== undefined &&
      !(Number.isInteger(limit) && limit >= 1 && limit <= MAX_ACTIVE_LIMIT)
      ? `Enter a whole number from 1 to ${MAX_ACTIVE_LIMIT}.`
      : null;
  });

  protected readonly blocked = computed(
    () =>
      !!this.limitError() ||
      this.channels().some(({ changed, error }) => changed && !!error),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.service.load().subscribe({
      next: (settings) => this.accept(settings),
      error: (error) =>
        this.loadError.set(
          apiErrorMessage(error, 'Could not load the site settings.'),
        ),
    });
  }

  protected set<K extends keyof SiteSettings>(
    key: K,
    value: SiteSettings[K] | undefined,
  ): void {
    if (value === undefined) return;
    this.saveError.set(null);
    if (this.refused()?.field === key) this.refused.set(null);
    this.draft.update((draft) => draft && { ...draft, [key]: value });
  }

  protected setChannel(key: ChannelSetting, text: string): void {
    this.set(key, channelIdFrom(text));
  }

  protected revert(): void {
    const saved = this.saved();
    if (saved) this.accept(saved);
  }

  protected save(): void {
    if (this.saving() || this.blocked() || !this.changeCount()) return;
    this.saving.set(true);
    this.saveError.set(null);
    this.service.save(this.changes()).subscribe({
      next: (settings) => {
        this.saving.set(false);
        this.accept(settings);
      },
      error: (error) => {
        this.saving.set(false);
        const { field, reason } = toApiError(error)?.details ?? {};
        if (typeof field === 'string' && typeof reason === 'string')
          this.refused.set({ field, reason });
        else
          this.saveError.set(
            apiErrorMessage(error, 'Could not save the site settings.'),
          );
      },
    });
  }

  protected sendTest(key: ChannelSetting): void {
    this.testing.set(key);
    this.service.sendTest(key).subscribe({
      next: ({ sent }) => {
        this.testing.set(null);
        if (sent) this.toast.success('Test message sent to Discord.');
        else this.toast.error('The bot could not post in that channel.');
      },
      error: (error) => {
        this.testing.set(null);
        this.toast.error(
          apiErrorMessage(error, 'Could not send a test message.'),
        );
      },
    });
  }

  async canDeactivate(): Promise<boolean> {
    if (!this.changeCount()) return true;
    return this.dialog.confirm('Leave without saving?', {
      message: 'Your changes to these settings will be lost.',
      confirmLabel: 'Discard Changes',
      confirmColor: 'danger',
    });
  }

  private accept(settings: AdminSettings): void {
    this.saved.set(settings);
    this.draft.set({ ...settings.settings });
    this.refused.set(null);
    this.saveError.set(null);
  }

  private channelError(key: ChannelSetting, value: string): string | null {
    const refused = this.refused();
    if (refused?.field === key) return refused.reason;
    if (!value)
      return key === 'summaryChannelId' ? null : 'Choose a channel.';
    return CHANNEL_ID.test(value) ? null : 'Paste a channel link or its ID.';
  }
}
