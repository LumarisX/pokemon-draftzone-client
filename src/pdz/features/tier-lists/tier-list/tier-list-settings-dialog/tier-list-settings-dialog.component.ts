import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  WritableSignal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { TierListEditGate } from '@pdz/features/tier-lists/tier-list-edit-gate.service';
import {
  canEditTierList,
  TierListMeta,
  TierListSettings,
} from '@pdz/features/tier-lists/tier-list.model';
import { TierListService } from '@pdz/features/tier-lists/tier-list.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { DIALOG_DATA, DialogRef } from '@pdz/shared/dialogs/dialog/dialog.service';
import { FormatSelectComponent } from '@pdz/shared/dropdowns/format-select/format.component';
import { RulesetSelectComponent } from '@pdz/shared/dropdowns/ruleset-select/ruleset.component';
import {
  FieldErrorDirective,
  FieldHintDirective,
} from '@pdz/shared/inputs/field/field-message.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';

export type TierListSettingsDialogData = TierListSettings & {
  unlocked: boolean;
  meta: WritableSignal<TierListMeta | null>;
};

export type TierListSettingsResult = TierListSettings & { version: number };

const MAX_TAGS = 8;

@Component({
  selector: 'pdz-tier-list-settings-dialog',
  imports: [
    ReactiveFormsModule,
    ButtonComponent,
    FieldComponent,
    FieldErrorDirective,
    FieldHintDirective,
    InputDirective,
    FormatSelectComponent,
    RulesetSelectComponent,
  ],
  templateUrl: './tier-list-settings-dialog.component.html',
  styleUrls: ['./tier-list-settings-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TierListSettingsDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<TierListSettingsResult>;
  protected readonly data = inject<TierListSettingsDialogData>(DIALOG_DATA);
  private readonly tierListService = inject(TierListService);
  private readonly gate = inject(TierListEditGate);
  private readonly fb = inject(FormBuilder);

  protected readonly isSaving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly canChangeRules = computed(
    () =>
      canEditTierList(this.data.access) &&
      (!this.data.meta()?.locked || this.data.unlocked),
  );
  protected readonly canTag = computed(
    () => !this.data.meta()?.tournament && this.data.access === 'manage',
  );

  protected readonly form = this.fb.nonNullable.group({
    name: [this.data.name, [Validators.required, Validators.maxLength(100)]],
    description: [this.data.description ?? '', Validators.maxLength(500)],
    tags: [(this.data.tags ?? []).join(', ')],
    format: [this.data.format],
    ruleset: [this.data.ruleset],
  });

  private tagsFrom(text: string): string[] {
    return [
      ...new Set(
        text
          .split(',')
          .map((tag) => tag.trim().toLowerCase())
          .filter(Boolean),
      ),
    ].slice(0, MAX_TAGS);
  }

  protected async onSave(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.form.pristine) {
      this.ref.close();
      return;
    }
    this.isSaving.set(true);
    this.saveError.set(null);

    const raw = this.form.getRawValue();
    const name = raw.name.trim();
    const description = raw.description.trim();
    const rulesChanged =
      this.canChangeRules() &&
      (raw.format !== this.data.format || raw.ruleset !== this.data.ruleset);
    const payload: Partial<TierListSettings> & { unlocked?: boolean } = {
      ...(name !== this.data.name && { name }),
      ...(description !== (this.data.description ?? '') && { description }),
      ...(this.canTag() && { tags: this.tagsFrom(raw.tags) }),
      ...(this.canChangeRules() &&
        raw.format !== this.data.format && { format: raw.format }),
      ...(this.canChangeRules() &&
        raw.ruleset !== this.data.ruleset && { ruleset: raw.ruleset }),
      ...(rulesChanged && this.data.unlocked && { unlocked: true }),
    };

    try {
      const saved = await this.gate.save(
        this.data.meta,
        (shared) =>
          this.tierListService.updateSettings({ ...payload, ...(shared && { shared }) }),
        { changesContent: rulesChanged, unlocked: this.data.unlocked },
      );
      if (saved) this.ref.close({ ...saved.settings, version: saved.version });
    } catch (err) {
      this.saveError.set(apiErrorMessage(err, 'Could not save the settings.'));
    } finally {
      this.isSaving.set(false);
    }
  }
}
