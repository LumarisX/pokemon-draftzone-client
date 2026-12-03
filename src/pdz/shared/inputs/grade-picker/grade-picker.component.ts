import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
  model,
} from '@angular/core';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import {
  GRADE_LETTERS,
  GradeLetter,
  GradeModifier,
  gradeColor,
  gradeFrom,
  gradeLetter,
  gradeModifier,
} from '@pdz/shared/data/grade/grade';

const MODIFIERS: { value: GradeModifier; label: string; name: string }[] = [
  { value: -1, label: '−', name: 'Minus' },
  { value: 1, label: '+', name: 'Plus' },
];

@Component({
  selector: 'pdz-grade-picker',
  imports: [ButtonComponent],
  templateUrl: './grade-picker.component.html',
  styleUrl: './grade-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pdz-grade-picker' },
})
export class GradePickerComponent {
  readonly value = model<number | null>(null);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly ariaLabel = input('Grade', { alias: 'aria-label' });

  protected readonly letters = GRADE_LETTERS;
  protected readonly modifiers = MODIFIERS;

  protected readonly letter = computed(() => {
    const value = this.value();
    return value === null ? null : gradeLetter(value);
  });

  protected readonly modifier = computed(() => {
    const value = this.value();
    return value === null ? 0 : gradeModifier(value);
  });

  protected readonly canModify = computed(() => {
    const letter = this.letter();
    return !!letter && letter !== 'S' && letter !== 'F';
  });

  protected fill(letter: GradeLetter): string | null {
    return gradeColor(gradeFrom(letter));
  }

  protected pick(letter: GradeLetter): void {
    if (this.letter() === letter) return;
    this.value.set(gradeFrom(letter, this.modifier()));
  }

  protected toggle(modifier: GradeModifier): void {
    const letter = this.letter();
    if (!letter) return;
    this.value.set(
      gradeFrom(letter, this.modifier() === modifier ? 0 : modifier),
    );
  }

  protected clear(): void {
    this.value.set(null);
  }
}
