import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  DIALOG_DATA,
  DialogRef,
} from '@pdz/shared/dialogs/dialog/dialog.service';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import {
  FieldErrorDirective,
  FieldHintDirective,
} from '@pdz/shared/inputs/field/field-message.directive';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { SelectOptionComponent } from '@pdz/shared/dropdowns/select/select-option.component';
import { SelectComponent } from '@pdz/shared/dropdowns/select/select.component';
import { SegmentedOptionComponent } from '@pdz/shared/inputs/segmented/segmented-option.component';
import { SegmentedComponent } from '@pdz/shared/inputs/segmented/segmented.component';
import { isReservedTierName } from '@pdz/features/tier-lists/tier-list/tier-list.utils';

export interface TierDialogData {
  tier?: { name: string; cost?: number };
  existing?: string[];
  position?: number;
  remove?: () => Promise<boolean>;
}

export interface TierValues {
  name: string;
  cost: number;
}

export interface TierDialogResult {
  tiers: TierValues[];
  position?: number;
}

type AddCount = 'one' | 'several';
type BulkKind = 'range' | 'list';
type AddMode = 'one' | BulkKind;

const NAME_MAX = 30;
const RANGE_MAX = 100;

function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

function pointsName(cost: number): string {
  return cost === 1 ? '1 Point' : `${cost} Points`;
}

function numericCost(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function parseLine(line: string): TierValues | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const match = /^(.+?)\s*[,\t]\s*(-?\d+(?:\.\d+)?)$/.exec(trimmed);
  if (match) return { name: match[1].trim(), cost: Number(match[2]) };
  return { name: trimmed, cost: numericCost(trimmed) ?? 0 };
}

function nameProblem(name: string): string | null {
  if (name.length > NAME_MAX) return `Tier names cannot exceed ${NAME_MAX} characters`;
  if (isReservedTierName(name)) return 'Untiered and Banned are built in; pick another name';
  return null;
}

@Component({
  selector: 'pdz-tier-edit-dialog',
  imports: [
    FormsModule,
    ButtonComponent,
    FieldComponent,
    FieldErrorDirective,
    FieldHintDirective,
    InputDirective,
    SegmentedComponent,
    SegmentedOptionComponent,
    SelectComponent,
    SelectOptionComponent,
  ],
  templateUrl: './tier-edit-dialog.component.html',
  styleUrls: ['./tier-edit-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TierEditDialogComponent {
  protected readonly ref = inject(DialogRef) as DialogRef<TierDialogResult>;
  protected readonly data = (inject(DIALOG_DATA) ?? {}) as TierDialogData;

  protected readonly isAddMode = !this.data.tier;
  private readonly existing = new Set((this.data.existing ?? []).map(nameKey));

  protected readonly count = signal<AddCount>('one');
  protected readonly kind = signal<BulkKind>('range');
  protected readonly activeMode = computed<AddMode>(() =>
    this.isAddMode && this.count() === 'several' ? this.kind() : 'one',
  );
  protected readonly submitted = signal(false);

  protected readonly name = signal(this.data.tier?.name ?? '');
  protected readonly cost = signal<number | null>(this.data.tier?.cost ?? 0);
  protected readonly position = signal(this.data.position ?? 0);
  protected readonly positions = this.positionOptions();

  protected readonly rangeHigh = signal<number | null>(20);
  protected readonly rangeLow = signal<number | null>(1);

  protected readonly listText = signal('');

  protected readonly nameError = computed(() => {
    const name = this.name().trim();
    if (!name) return this.submitted() ? 'Tier name is required' : null;
    const problem = nameProblem(name);
    if (problem) return problem;
    if (this.existing.has(nameKey(name))) return 'Another tier already has this name';
    return null;
  });

  protected readonly costError = computed(() =>
    this.submitted() && this.cost() == null ? 'Required' : null,
  );

  private readonly rangeTiers = computed<TierValues[]>(() => {
    const high = this.rangeHigh();
    const low = this.rangeLow();
    if (high == null || low == null) return [];
    if (!Number.isInteger(high) || !Number.isInteger(low)) return [];
    const top = Math.max(high, low);
    const bottom = Math.min(high, low);
    if (top - bottom + 1 > RANGE_MAX) return [];
    const tiers: TierValues[] = [];
    for (let cost = top; cost >= bottom; cost--) {
      tiers.push({ name: pointsName(cost), cost });
    }
    return tiers;
  });

  protected readonly rangeError = computed(() => {
    const high = this.rangeHigh();
    const low = this.rangeLow();
    if (high == null || low == null) return 'Enter both ends of the range';
    if (!Number.isInteger(high) || !Number.isInteger(low)) return 'Use whole numbers';
    if (Math.abs(high - low) + 1 > RANGE_MAX) return `Up to ${RANGE_MAX} tiers at once`;
    return null;
  });

  private readonly listTiers = computed(() =>
    this.listText()
      .split(/\r?\n/)
      .map(parseLine)
      .filter((tier): tier is TierValues => tier !== null),
  );

  protected readonly listError = computed(() => {
    for (const tier of this.listTiers()) {
      const problem = nameProblem(tier.name);
      if (problem) return `${tier.name}: ${problem}`;
    }
    return null;
  });

  protected readonly bulk = computed(() => {
    const all = this.kind() === 'range' ? this.rangeTiers() : this.listTiers();
    const seen = new Set(this.existing);
    const fresh = all.filter((tier) => {
      const key = nameKey(tier.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { fresh, skipped: all.length - fresh.length };
  });

  protected readonly bulkEmptyError = computed(() => {
    if (!this.submitted() || this.bulk().fresh.length > 0) return null;
    return this.bulk().skipped > 0
      ? 'Those tiers are already in the list'
      : 'Add at least one tier';
  });

  protected readonly submitLabel = computed(() => {
    if (!this.isAddMode) return 'Save Changes';
    if (this.activeMode() === 'one') return 'Add Tier';
    const count = this.bulk().fresh.length;
    return count === 1 ? 'Add 1 Tier' : `Add ${count} Tiers`;
  });

  protected setName(value: string): void {
    this.name.set(value);
    const cost = numericCost(value);
    if (cost != null) this.cost.set(cost);
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.activeMode() === 'one') {
      const cost = this.cost();
      if (this.nameError() || cost == null) return;
      this.ref.close({
        tiers: [{ name: this.name().trim(), cost: Number(cost) }],
        ...(this.positions.length > 0 && { position: this.position() }),
      });
      return;
    }
    const error = this.kind() === 'range' ? this.rangeError() : this.listError();
    if (error || this.bulk().fresh.length === 0) return;
    this.ref.close({ tiers: this.bulk().fresh });
  }

  private positionOptions(): { value: number; label: string }[] {
    const others = this.data.existing?.length ?? 0;
    if (this.data.position == null || others === 0) return [];
    const total = others + 1;
    return Array.from({ length: total }, (_, index) => ({
      value: index,
      label: `${index + 1} of ${total}`,
    }));
  }

  protected async remove(): Promise<void> {
    if (await this.data.remove?.()) this.ref.close();
  }
}
