import { Clipboard } from '@angular/cdk/clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { getNameByPid } from '@pdz/shared/data/namedex';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { MenuTriggerDirective } from '@pdz/shared/menu/menu-trigger.directive';
import { MenuComponent } from '@pdz/shared/menu/menu.component';
import { MatchupStore } from '../state/matchup-store';

@Component({
  selector: 'pdz-team-transfer',
  imports: [
    ButtonComponent,
    FieldComponent,
    InputDirective,
    MenuComponent,
    MenuTriggerDirective,
  ],
  template: `
    <pdz-menu role="dialog" aria-label="Import from Showdown">
      <button
        pdz-button
        pdz-menu-trigger
        size="sm"
        variant="outlined"
        color="neutral"
        icon="download"
      >
        Import
      </button>
      <div class="transfer">
        <label pdz-field label="Showdown Team" [error]="error()">
          <textarea
            pdz-input
            rows="10"
            spellcheck="false"
            [value]="text()"
            (input)="text.set($any($event.target).value)"
          ></textarea>
        </label>
        <button pdz-button size="sm" (click)="import()">Import Sets</button>
      </div>
    </pdz-menu>
    <button
      pdz-button
      size="sm"
      variant="outlined"
      color="neutral"
      icon="content_copy"
      [disabledReason]="
        builder.team.sets().length === 0 ? 'There are no sets to copy' : null
      "
      (click)="copy()"
    >
      Copy Export
    </button>
  `,
  styleUrl: './team-transfer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamTransferComponent {
  protected readonly builder = inject(MatchupStore);
  private readonly clipboard = inject(Clipboard);
  private readonly toasts = inject(ToastService);
  private readonly menu = viewChild.required(MenuComponent);

  protected readonly text = signal('');
  protected readonly error = signal<string | null>(null);

  protected import(): void {
    const text = this.text().trim();
    if (!text) {
      this.error.set('Paste a team first.');
      return;
    }
    const missing = this.builder.importText(text);
    if (missing.length > 0) {
      this.error.set(
        `Not on your roster: ${missing.map((id) => getNameByPid(id) || id).join(', ')}`,
      );
      return;
    }
    this.error.set(null);
    this.text.set('');
    this.menu().close();
  }

  protected copy(): void {
    if (this.clipboard.copy(this.builder.exportText()))
      this.toasts.success('Team copied.');
    else this.toasts.error('Could not copy the team.');
  }
}
