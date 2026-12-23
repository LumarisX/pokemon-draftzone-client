import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { HelpComponent } from '@pdz/shared/help/help.component';
import { IconComponent } from '@pdz/shared/images/icon/icon.component';
import { SETTINGS_READ_ONLY } from './settings-read-only.token';

let nextSettingRowId = 0;

@Component({
  selector: 'pdz-setting-row',
  imports: [HelpComponent, IconComponent],
  template: `
    <div class="setting">
      <div class="setting__head">
        <h3 class="setting__title" [id]="headingId">{{ heading() }}</h3>
        @if (locked() && !quietLock()) {
          <pdz-icon
            class="setting__lock"
            name="lock"
            role="img"
            aria-label="Locked"
            [size]="16"
          />
        }
        @if (help(); as text) {
          <pdz-help [label]="heading()" [text]="text" />
        }
      </div>
      <fieldset
        class="setting__control"
        [attr.aria-labelledby]="headingId"
        [disabled]="off()"
      >
        <ng-content />
      </fieldset>
    </div>
    <fieldset
      class="setting__detail"
      [attr.aria-labelledby]="headingId"
      [disabled]="off()"
    >
      <ng-content select="[settingDetail]" />
    </fieldset>
  `,
  styleUrl: './setting-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingRowComponent {
  readonly heading = input.required<string>();
  readonly help = input<string>();
  readonly locked = input(false);
  readonly quietLock = input(false);
  readonly alwaysOpen = input(false);

  private readonly readOnly = inject(SETTINGS_READ_ONLY, { optional: true });
  protected readonly off = computed(
    () => this.locked() || (!this.alwaysOpen() && !!this.readOnly?.()),
  );

  protected readonly headingId = `pdz-setting-row-${nextSettingRowId++}`;
}
