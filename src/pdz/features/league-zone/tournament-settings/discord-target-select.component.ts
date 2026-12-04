import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { TournamentSettingsStore } from './tournament-settings.store';

type TargetOption = {
  id: string;
  label: string;
  group?: string;
  blockedReason?: string;
};

const ROLE_BLOCK_REASON = {
  position: 'Move the DraftZone role above it',
  permissions: 'Has moderator permissions',
} as const;

@Component({
  selector: 'pdz-discord-target-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonComponent,
    FieldComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  template: `
    <div pdz-field [label]="label()" [hint]="hintText()" [error]="errorText()">
      <div class="discord-target__row">
        <pdz-select
          searchable
          class="discord-target__select"
          [aria-label]="label()"
          [placeholder]="status() === 'loading' ? 'Loading…' : 'Select…'"
          [disabled]="disabled() || status() !== 'ready'"
          [value]="value()"
          (valueChange)="valueChange.emit($any($event))"
        >
          <pdz-option value="" label="None" />
          @if (missing()) {
            <pdz-option
              [value]="value()"
              [label]="
                kind() === 'channel' ? 'Unknown Channel' : 'Unknown Role'
              "
              description="The bot can't find it anymore"
              disabled
            />
          }
          @for (option of options(); track option.id) {
            <pdz-option
              [value]="option.id"
              [label]="option.label"
              [group]="option.group"
              [description]="option.blockedReason"
              [disabled]="!!option.blockedReason"
            />
          }
        </pdz-select>
        <ng-content />
      </div>
    </div>
    @if (status() === 'error') {
      <button
        pdz-button
        type="button"
        size="sm"
        variant="outlined"
        color="neutral"
        icon="refresh"
        (click)="store.loadDiscordTargets()"
      >
        Try Again
      </button>
    }
  `,
  styleUrl: './discord-target-select.component.scss',
})
export class DiscordTargetSelectComponent {
  readonly kind = input.required<'channel' | 'role'>();
  readonly label = input.required<string>();
  readonly value = input('');
  readonly disabled = input(false);
  readonly hint = input<string>();
  readonly valueChange = output<string>();

  protected readonly store = inject(TournamentSettingsStore);

  constructor() {
    this.store.ensureDiscordTargets();
  }

  protected readonly status = computed(
    () => this.store.discordTargets().status,
  );

  protected readonly options = computed<TargetOption[]>(() => {
    const targets = this.store.discordTargets();
    if (targets.status !== 'ready') return [];
    if (this.kind() === 'channel')
      return targets.channels.map((channel) => ({
        id: channel.id,
        label: `#${channel.name}`,
        group: channel.category ?? undefined,
        blockedReason: channel.canPost ? undefined : "The bot can't post here",
      }));
    return targets.roles.map((role) => ({
      id: role.id,
      label: `@${role.name}`,
      blockedReason: role.blocked ? ROLE_BLOCK_REASON[role.blocked] : undefined,
    }));
  });

  protected readonly missing = computed(
    () =>
      this.status() === 'ready' &&
      !!this.value() &&
      !this.options().some((option) => option.id === this.value()),
  );

  protected readonly errorText = computed(() => {
    const targets = this.store.discordTargets();
    return targets.status === 'error' ? targets.message : null;
  });

  protected readonly hintText = computed(
    () =>
      this.hint() ??
      (this.kind() === 'channel'
        ? 'Missing a channel? Ensure the bot has visibility to it.'
        : undefined),
  );
}
